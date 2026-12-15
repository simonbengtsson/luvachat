import { ORPCError } from "@orpc/server"
import { NATIVE_AUTH_REDIRECT_PREFIX } from "./core/authTokens"
import { getBucket } from "./core/bucket"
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

async function handleRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
) {
  const requestWithId = withRequestId(request)
  const url = new URL(requestWithId.url)
  let userId: string | undefined

  try {
    if (url.pathname.startsWith("/sync")) {
      const sessionRpc = await sessionOrpcHandler.handle(requestWithId, {
        prefix: "/sync/orpc",
        context: {
          request: requestWithId,
          env,
          waitUntil: ctx.waitUntil.bind(ctx),
        },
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
      // The app may not know this workspace's address yet (when it was picked
      // on the hub)
      redirectUrl.searchParams.set("server", url.origin)
      return Response.redirect(redirectUrl.toString(), 302)
    }

    // Message attachments in R2
    if (url.pathname.startsWith("/files/")) {
      // Bypasses Access like /sync, so check the session here
      userId = (await getSession(requestWithId, env)).id
      return await serveAsset(
        env,
        decodeURIComponent(url.pathname.slice("/files/".length)),
        requestWithId.method,
      )
    }

    return new Response("Not Found", { status: 404 })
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

const INLINE_CONTENT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/avif",
])

async function serveAsset(env: Env, key: string, method: string) {
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 })
  }
  const object = await getBucket(env)?.get(key)
  if (!object) {
    return new Response("Not Found", { status: 404 })
  }

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set("etag", object.httpEtag)
  headers.set("content-length", String(object.size))
  // Uploads are user content on the workspace's origin, so only plain images
  // are shown inline. Everything else (HTML, SVG, …) downloads, so it can't
  // run scripts with the viewer's session.
  const contentType = headers.get("content-type") ?? ""
  if (!INLINE_CONTENT_TYPES.has(contentType)) {
    // Keys are attachments/<id>-<file name>
    const fileName = key.split("/").pop()!.replace(/^[0-9a-f-]{36}-/, "")
    headers.set(
      "content-disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    )
  }
  headers.set("x-content-type-options", "nosniff")
  headers.set("content-security-policy", "sandbox; default-src 'none'")
  return new Response(method === "GET" ? object.body : null, { headers })
}
