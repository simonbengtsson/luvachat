import { migrations } from "../server/migrations"
import { DurableObject } from "cloudflare:workers"
import { eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/durable-sqlite/driver"
import { migrate } from "drizzle-orm/durable-sqlite/migrator"
import { generateVAPIDKeys } from "web-push"
import { generateAuthToken, hashAuthToken } from "./authTokens"
import {
  createInternalErrorResponse,
  getRequestId,
  logRequestError,
  logRuntimeError,
  withRequestId,
} from "./error-reporting"
import { orpcHandler } from "./orpcFunctions"
import type { VapidDetails } from "./push-server"
import { authTokensTable, kvTable, type User, usersTable } from "./schema"

const vapidDetailsKey = "vapidDetails"

export class SyncObject extends DurableObject {
  private db: ReturnType<typeof drizzle>
  private vapidDetails: VapidDetails | null = null

  constructor(state: DurableObjectState, env: Cloudflare.Env) {
    super(state, env)

    this.db = drizzle(state.storage)

    state.blockConcurrencyWhile(async () => {
      try {
        await migrate(this.db, { migrations })
        await this.ensureVapidDetails()
      } catch (error) {
        logRuntimeError("sync.constructor", error, {
          durableObject: "SyncObject",
        })
        throw error
      }
    })
  }

  async fetch(request: Request): Promise<Response> {
    const requestWithId = withRequestId(request)
    const requestId = getRequestId(requestWithId)
    const userId = requestWithId.headers.get("x-user-id")!

    try {
      const rpcResponse = await orpcHandler.handle(requestWithId, {
        prefix: "/sync/orpc",
        context: {
          db: this.db,
          env: this.env,
          userId,
          vapidDetails: this.vapidDetails,
          getWebSockets: this.ctx.getWebSockets.bind(this.ctx),
          waitUntil: this.ctx.waitUntil.bind(this.ctx),
        },
      })
      if (rpcResponse.matched) {
        return rpcResponse.response
      }

      if (requestWithId.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected websocket upgrade request", {
          status: 426,
        })
      }

      const [client, server] = Object.values(new WebSocketPair())
      server.serializeAttachment({
        userId,
        requestId,
        connectedOn: new Date().toISOString(),
      })
      this.ctx.acceptWebSocket(server, [userId])

      return new Response(null, {
        status: 101,
        webSocket: client,
      })
    } catch (error) {
      logRequestError("sync.fetch", requestWithId, error, {
        durableObject: "SyncObject",
        userId,
      })

      return createInternalErrorResponse(requestId)
    }
  }

  async createAuthToken(userId: string): Promise<string> {
    const token = generateAuthToken()
    await this.db.insert(authTokensTable).values({
      tokenHash: await hashAuthToken(token),
      userId,
      createdAt: new Date().toISOString(),
    })
    return token
  }

  async getAuthTokenUserId(token: string): Promise<string | null> {
    const [row] = await this.db
      .select({ userId: authTokensTable.userId })
      .from(authTokensTable)
      .where(eq(authTokensTable.tokenHash, await hashAuthToken(token)))
    return row?.userId ?? null
  }

  // Records a Cloudflare Access user on sign-in and keeps their email current
  async signInUser(user: {
    id: string
    email: string
    name: string | null
    imageUrl: string | null
  }): Promise<User> {
    const now = new Date().toISOString()
    const [row] = await this.db
      .insert(usersTable)
      .values({ ...user, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: usersTable.id,
        set: { email: user.email, updatedAt: now },
      })
      .returning()
    return row
  }

  async getUser(id: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
    return row ?? null
  }

  async getUsers(): Promise<User[]> {
    return this.db.select().from(usersTable)
  }

  async setUserName(id: string, name: string): Promise<void> {
    await this.db
      .update(usersTable)
      .set({ name, updatedAt: new Date().toISOString() })
      .where(eq(usersTable.id, id))
  }

  async deleteAuthToken(token: string): Promise<void> {
    await this.db
      .delete(authTokensTable)
      .where(eq(authTokensTable.tokenHash, await hashAuthToken(token)))
  }

  private async ensureVapidDetails(): Promise<void> {
    const existing = await this.getKvRecord<VapidDetails>(vapidDetailsKey)
    if (existing) {
      this.vapidDetails = existing
      return
    }

    const keys = generateVAPIDKeys()
    const newDetails = {
      subject: `mailto:luvachat-contact@luvabase.com`,
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
    }
    await this.saveKvRecord(vapidDetailsKey, newDetails)
    this.vapidDetails = newDetails
  }

  private async getKvRecord<T>(key: string): Promise<T | null> {
    const existingKvRecord = await this.db
      .select({
        value: kvTable.value,
      })
      .from(kvTable)
      .where(eq(kvTable.key, key))
      .limit(1)

    const existing = existingKvRecord[0]
    if (!existing) {
      return null
    }

    return JSON.parse(existing.value) as T
  }

  private async saveKvRecord(key: string, value: unknown): Promise<void> {
    const now = new Date().toISOString()
    await this.db
      .insert(kvTable)
      .values({
        key,
        value: JSON.stringify(value),
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: kvTable.key,
        set: {
          value: JSON.stringify(value),
          updatedAt: now,
        },
      })
  }

  webSocketClose(ws: WebSocket, code: number, reason: string): void {
    console.log("[sync] websocket closed", {
      clientId: this.getUserId(ws),
      code,
      reason,
      connectedClients: this.ctx.getWebSockets().length,
    })
  }

  webSocketError(ws: WebSocket, error: unknown): void {
    const attachment = this.getAttachment(ws)

    logRuntimeError("sync.websocket", error, {
      durableObject: "SyncObject",
      userId: attachment?.userId,
      requestId: attachment?.requestId,
      connectedClients: this.ctx.getWebSockets().length,
    })
  }

  private getAttachment(
    ws: WebSocket,
  ): { requestId?: string; userId: string } | null {
    return ws.deserializeAttachment() as {
      requestId?: string
      userId: string
    } | null
  }

  private getUserId(ws: WebSocket): string {
    const attachment = this.getAttachment(ws)
    return attachment?.userId ?? "<unknown user id>"
  }
}
