import { z } from "zod"
import { type ApnsSecrets, sendApnsNotification } from "../core/apns"
import {
  handleOAuthCallback,
  type OAuthEnv,
  startOAuth,
} from "./cloudflareOAuth"
import { handleWorkspacePages, type WorkspacePagesEnv } from "./workspacePages"

// Global Luvachat worker. Self-hosted workspaces can't sign pushes for the
// published app (APNs keys belong to the publisher's Apple team), so they send
// them through POST /push/apns here. /connect signs in with Cloudflare and
// /new creates a workspace on the user's account.
type Env = ApnsSecrets &
  OAuthEnv &
  WorkspacePagesEnv & { PUSH_RATE_LIMIT: RateLimit }

const apnsRequestSchema = z.object({
  token: z.object({
    token: z.string().regex(/^[0-9a-f]{64,200}$/i),
    environment: z.enum(["development", "production"]),
  }),
  payload: z.object({
    title: z.string().max(200),
    body: z.string().max(2000),
    url: z.string().max(500),
    threadId: z.string().max(200),
  }),
})

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === "POST" && url.pathname === "/push/apns") {
      const parsed = apnsRequestSchema.safeParse(await request.json())
      if (!parsed.success) {
        return Response.json({ error: "Invalid request" }, { status: 400 })
      }

      const { token, payload } = parsed.data
      const { success } = await env.PUSH_RATE_LIMIT.limit({ key: token.token })
      if (!success) {
        return Response.json({ status: "failed" }, { status: 429 })
      }

      const status = await sendApnsNotification(env, token, payload)
      return Response.json({ status })
    }

    if (url.pathname === "/connect") {
      return startOAuth(request, env)
    }
    if (url.pathname === "/oauth/callback") {
      return handleOAuthCallback(request, env)
    }
    const workspacePage = await handleWorkspacePages(request, env)
    if (workspacePage) {
      return workspacePage
    }

    return new Response("Not Found", { status: 404 })
  },
}
