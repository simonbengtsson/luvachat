import { os } from "@orpc/server"
import type { ResponseHeadersPluginContext } from "@orpc/server/plugins"
import type { RuntimeEnv } from "luvabase/runtime"
import { z } from "zod"
import { getAppErrorView, isAppError } from "../appError"
import { getBucket } from "../bucket"
import { getHubUrl, type HubEnv } from "../hub"
import { getBearerToken } from "../authTokens"
import type { CloudflareAccessEnv } from "../cloudflareAccess"
import { recordVisit, type LuvaflareKvEnv } from "../luvaflareKv"
import {
  DEV_USER_COOKIE_NAME,
  getDeploymentMode,
  getMembers,
  getSession as getLuvaSession,
} from "../luvabase"

type SessionEnv = CloudflareAccessEnv &
  RuntimeEnv &
  HubEnv &
  LuvaflareKvEnv & { LUVABASE_POD_ADMIN_URL?: string }

export type SessionOrpcContext = ResponseHeadersPluginContext & {
  env: SessionEnv
  request: Request
  waitUntil: (promise: Promise<unknown>) => void
}

const base = os.$context<SessionOrpcContext>()

export const getSession = base.handler(({ context }) =>
  getLuvaSession(context.request, context.env),
)

export const getSidebarSession = base.handler(async ({ context }) => {
  const { request, env, waitUntil } = context
  const deploymentMode = getDeploymentMode(request, env)
  // Workspaces set up on the hub live at luvachat-<slug>.*.workers.dev
  const hostLabel = new URL(request.url).hostname.split(".")[0]
  const result = {
    deploymentMode,
    workspaceName: hostLabel.startsWith("luvachat-")
      ? hostLabel.slice("luvachat-".length)
      : null,
    logoutUrl:
      deploymentMode === "cloudflare" ? "/cdn-cgi/access/logout" : null,
    // Where to manage (e.g. update) this workspace: Luvabase's admin, or
    // the hub for workspaces on a Cloudflare account
    manageUrl:
      deploymentMode === "luvabase"
        ? env.LUVABASE_POD_ADMIN_URL || null
        : deploymentMode === "cloudflare"
          ? getHubUrl(env)
          : null,
    // Where to let more people in: the hub's Members page for workspaces
    // from the hub (which sets CF_ACCOUNT_ID). Other installs manage their
    // own Access rules
    manageMembersUrl:
      deploymentMode === "luvabase"
        ? env.LUVABASE_POD_ADMIN_URL || null
        : deploymentMode === "cloudflare" && env.CF_ACCOUNT_ID
          ? `${getHubUrl(env)}/members?account=${encodeURIComponent(env.CF_ACCOUNT_ID)}`
          : null,
    // Off when the worker has no R2 bucket. Workspaces from the hub (which
    // sets CF_ACCOUNT_ID) set it up again from My apps.
    attachmentsEnabled: Boolean(getBucket(env)),
    attachmentsSetupUrl:
      deploymentMode === "cloudflare" && env.CF_ACCOUNT_ID
        ? `${getHubUrl(env)}/my-apps`
        : null,
  }

  try {
    const session = await getLuvaSession(request, env)
    const user =
      deploymentMode === "cloudflare"
        ? await env.SyncObject.getByName("workspace").getUser(session.id)
        : null
    if (user) {
      waitUntil(recordVisit(env, hostLabel, user))
    }
    // Cloudflare Access users pick a name after their first sign-in
    const needsName = deploymentMode === "cloudflare" && !user?.name
    return { ...result, session, needsName, setupError: null }
  } catch (error) {
    if (!isAppError(error)) {
      throw error
    }
    return {
      ...result,
      session: null,
      needsName: false,
      setupError: getAppErrorView(error),
    }
  }
})

export const setProfileName = base
  .input(z.object({ name: z.string().trim().min(1).max(80) }))
  .handler(async ({ context, input }) => {
    const session = await getLuvaSession(context.request, context.env)
    await context.env.SyncObject.getByName("workspace").setUserName(
      session.id,
      input.name,
    )
  })

export const getWorkspaceMembers = base.handler(({ context }) =>
  getMembers(context.request, context.env),
)

export const switchDevUser = base
  .input(z.object({ userId: z.string().min(1) }))
  .handler(async ({ context, input }) => {
    const members = await getMembers(context.request, context.env)
    if (!members.some((member) => member.id === input.userId)) {
      throw new Error("Unknown dev user")
    }

    context.resHeaders?.append(
      "Set-Cookie",
      `${DEV_USER_COOKIE_NAME}=${encodeURIComponent(input.userId)}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax`,
    )
  })

// Lets native clients log out by revoking the bearer token they're using
export const revokeAuthToken = base.handler(async ({ context }) => {
  const token = getBearerToken(context.request)
  if (token) {
    await context.env.SyncObject.getByName("workspace").deleteAuthToken(token)
  }
})
