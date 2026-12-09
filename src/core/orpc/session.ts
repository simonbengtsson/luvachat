import { os } from "@orpc/server"
import type { ResponseHeadersPluginContext } from "@orpc/server/plugins"
import type { RuntimeEnv } from "luvabase/runtime"
import { z } from "zod"
import { getAppErrorView, isAppError } from "../appError"
import { getBearerToken } from "../authTokens"
import type { CloudflareAccessEnv } from "../cloudflareAccess"
import {
  DEV_USER_COOKIE_NAME,
  getDeploymentMode,
  getMembers,
  getSession as getLuvaSession,
} from "../luvabase"

type SessionEnv = CloudflareAccessEnv &
  RuntimeEnv & { LUVABASE_POD_ADMIN_URL?: string }

export type SessionOrpcContext = ResponseHeadersPluginContext & {
  env: SessionEnv
  request: Request
}

const base = os.$context<SessionOrpcContext>()

export const getSession = base.handler(({ context }) =>
  getLuvaSession(context.request, context.env),
)

export const getSidebarSession = base.handler(async ({ context }) => {
  const { request, env } = context
  const deploymentMode = getDeploymentMode(request, env)
  const result = {
    deploymentMode,
    logoutUrl:
      deploymentMode === "cloudflare" ? "/cdn-cgi/access/logout" : null,
    luvabaseAdminUrl: env.LUVABASE_POD_ADMIN_URL || null,
  }

  try {
    const session = await getLuvaSession(request, env)
    return { ...result, session, setupError: null }
  } catch (error) {
    if (!isAppError(error)) {
      throw error
    }
    return { ...result, session: null, setupError: getAppErrorView(error) }
  }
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
