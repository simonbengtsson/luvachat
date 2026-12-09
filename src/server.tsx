import { ORPCError } from "@orpc/server"
import handler from "@tanstack/react-start/server-entry"
import { NATIVE_AUTH_REDIRECT_PREFIX } from "./core/authTokens"
import {
  createInternalErrorHtmlResponse,
  createInternalErrorResponse,
  isDocumentRequest,
  logRequestError,
  withRequestId,
} from "./core/error-reporting"
import { getSession } from "./core/luvabase"
import { handleMcpRequest } from "./core/mcp"
import { sessionOrpcHandler } from "./core/orpcFunctions"

export { SyncObject } from "./core/SyncObject"

export default {
  fetch: handleRequest,
}

async function handleRequest(request: Request, env: Env) {
  const requestWithId = withRequestId(request)
  const url = new URL(requestWithId.url)
  let userId: string | undefined

  try {
    if (url.pathname.startsWith("/sync")) {
      const sessionRpc = await sessionOrpcHandler.handle(requestWithId, {
        prefix: "/sync/orpc",
        context: { request: requestWithId, env },
      })
      if (sessionRpc.matched) {
        return sessionRpc.response
      }

      const session = await getSession(requestWithId, env)
      userId = session.id
      const syncObject = env.SyncObject.getByName("workspace")
      const headers = new Headers(requestWithId.headers)
      headers.set("x-user-id", session.id)
      return await syncObject.fetch(new Request(requestWithId, { headers }))
    }

    if (url.pathname === "/mcp") {
      return await handleMcpRequest(requestWithId, env)
    }

    // Native sign-in: opened in an in-app browser that is signed in through
    // the normal web auth, then redirects back to the app with a bearer token.
    if (url.pathname === "/auth/native") {
      const redirectUri = url.searchParams.get("redirect_uri") ?? ""
      if (!redirectUri.startsWith(NATIVE_AUTH_REDIRECT_PREFIX)) {
        return new Response("Invalid redirect_uri", { status: 400 })
      }
      const session = await getSession(requestWithId, env)
      userId = session.id
      const token = await env.SyncObject.getByName(
        "workspace",
      ).createAuthToken(session.id)
      const redirectUrl = new URL(redirectUri)
      redirectUrl.searchParams.set("token", token)
      return Response.redirect(redirectUrl.toString(), 302)
    }

    return await handler.fetch(requestWithId)
  } catch (error) {
    if (error instanceof ORPCError && error.status === 401) {
      return new Response("Unauthorized", { status: 401 })
    }

    const requestId = requestWithId.headers.get("x-request-id")!

    logRequestError("worker.fetch", requestWithId, error, {
      userId,
    })

    if (isDocumentRequest(requestWithId)) {
      return createInternalErrorHtmlResponse(requestId)
    }

    return createInternalErrorResponse(requestId)
  }
}
