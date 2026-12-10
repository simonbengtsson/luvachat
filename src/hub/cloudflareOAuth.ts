// Sign in with Cloudflare OAuth on luvachat.app. The access token is kept in
// an encrypted cookie for its lifetime (an hour) so the user can create a
// workspace with it; nothing is stored on the server.
//
// Setup: create an OAuth client in the Cloudflare dashboard with redirect URL
// https://luvachat.app/oauth/callback (and http://localhost:8787/oauth/callback
// for wrangler dev), then set CLOUDFLARE_CLIENT_ID as a var and
// CLOUDFLARE_CLIENT_SECRET as a secret on the hub.
export type OAuthEnv = {
  CLOUDFLARE_CLIENT_ID?: string
  CLOUDFLARE_CLIENT_SECRET?: string
}

// Wrangler's endpoints (the self-managed client docs don't list them yet)
const AUTHORIZE_URL = "https://dash.cloudflare.com/oauth2/auth"
const TOKEN_URL = "https://dash.cloudflare.com/oauth2/token"
const API = "https://api.cloudflare.com/client/v4"

// Everything provisioning needs (from `cf iam oauth-scopes list`). Override
// with /connect?scope=a+b+c to experiment.
const DEFAULT_SCOPES = [
  "account-settings.read",
  "user-details.read",
  // "Workers: Admin" in the dashboard. Editor can't create new Workers
  "workers-scripts.admin",
  "workers-r2.write",
  "access.write",
  "access-acct.write",
  "offline_access",
].join(" ")

const FLOW_COOKIE = "luvachat_oauth"
const SESSION_COOKIE = "luvachat_session"

// Redirects to Cloudflare's consent page, keeping state and the PKCE verifier
// in a short-lived cookie
export async function startOAuth(request: Request, env: OAuthEnv) {
  const url = new URL(request.url)
  const state = randomString()
  const verifier = randomString()

  const authorizeUrl = new URL(AUTHORIZE_URL)
  authorizeUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: env.CLOUDFLARE_CLIENT_ID!,
    redirect_uri: `${url.origin}/oauth/callback`,
    scope: url.searchParams.get("scope") ?? DEFAULT_SCOPES,
    state,
    code_challenge: await sha256Base64Url(verifier),
    code_challenge_method: "S256",
  }).toString()

  return new Response(null, {
    status: 302,
    headers: {
      location: authorizeUrl.toString(),
      "set-cookie": `${FLOW_COOKIE}=${state}.${verifier}; Path=/oauth; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
    },
  })
}

export async function handleOAuthCallback(request: Request, env: OAuthEnv) {
  const url = new URL(request.url)
  const error = url.searchParams.get("error")
  if (error) {
    return page("Sign-in failed", `<pre>${escape(url.search)}</pre>`)
  }

  const [state, verifier] = (getCookie(request, FLOW_COOKIE) ?? "").split(".")
  if (!state || state !== url.searchParams.get("state")) {
    return page("Sign-in expired", `<p><a href="/connect">Try again</a></p>`)
  }

  const tokenResponse = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: url.searchParams.get("code")!,
      redirect_uri: `${url.origin}/oauth/callback`,
      client_id: env.CLOUDFLARE_CLIENT_ID!,
      client_secret: env.CLOUDFLARE_CLIENT_SECRET!,
      code_verifier: verifier,
    }),
  })
  const token = (await tokenResponse.json()) as Record<string, unknown>
  if (!tokenResponse.ok) {
    return page(
      "Token exchange failed",
      `<pre>${escape(JSON.stringify(token, null, 2))}</pre>`,
    )
  }

  return new Response(null, {
    status: 302,
    headers: [
      ["location", "/workspaces"],
      ["set-cookie", `${FLOW_COOKIE}=; Path=/oauth; Max-Age=0`],
      [
        "set-cookie",
        `${SESSION_COOKIE}=${await encrypt(env, token.access_token as string)}; Path=/; Max-Age=${Number(token.expires_in) - 60}; HttpOnly; Secure; SameSite=Lax`,
      ],
    ],
  })
}

// The signed-in user's access token, or null when signed out or expired
export async function getAccessToken(request: Request, env: OAuthEnv) {
  const value = getCookie(request, SESSION_COOKIE)
  return value ? decrypt(env, value).catch(() => null) : null
}

// Tries the read version of every API call provisioning needs, per account
export async function renderDiagnostics(accessToken: string) {
  const get = async (path: string) => {
    const response = await fetch(`${API}${path}`, {
      headers: { authorization: `Bearer ${accessToken}` },
    })
    const body = (await response.json().catch(() => null)) as {
      result?: unknown
      errors?: { message: string }[]
    } | null
    return { status: response.status, body }
  }

  const accounts = await get("/accounts")
  const accountList = (accounts.body?.result ?? []) as {
    id: string
    name: string
  }[]

  const sections = await Promise.all(
    accountList.map(async (account) => {
      const checks = {
        "Workers scripts": `/accounts/${account.id}/workers/scripts`,
        "workers.dev subdomain": `/accounts/${account.id}/workers/subdomain`,
        "R2 buckets": `/accounts/${account.id}/r2/buckets`,
        "Access organization": `/accounts/${account.id}/access/organizations`,
        "Access apps": `/accounts/${account.id}/access/apps`,
        "Access identity providers": `/accounts/${account.id}/access/identity_providers`,
      }
      const rows = await Promise.all(
        Object.entries(checks).map(async ([label, path]) => {
          const { status, body } = await get(path)
          const detail =
            status === 200 ? "" : (body?.errors?.[0]?.message ?? "")
          return `<tr><td>${label}</td><td class="${status === 200 ? "ok" : "fail"}">${status}</td><td>${escape(detail)}</td></tr>`
        }),
      )
      return `<h2>${escape(account.name)} <small>${account.id}</small></h2>
        <table>${rows.join("")}</table>`
    }),
  )

  return `
    <p>GET /accounts: ${accounts.status}</p>
    ${sections.join("")}
    <p><a href="/workspaces">Your workspaces</a> · <a href="/connect">Connect again</a> (add <code>?scope=…</code> to try other scopes)</p>`
}

export function page(title: string, body: string) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · Luvachat</title>
    <link rel="icon" href="/favicon.png">
    <style>
      body { font: 15px/1.5 system-ui, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 16px; }
      table { border-collapse: collapse; width: 100%; }
      td { border-bottom: 1px solid #8884; padding: 6px 8px 6px 0; vertical-align: top; }
      small, code { color: #888; } .ok { color: #16a34a; } .fail { color: #dc2626; }
      pre { white-space: pre-wrap; overflow-wrap: anywhere; }
      label { display: block; margin: 16px 0 4px; font-weight: 600; }
      input, select, button { font: inherit; padding: 8px 10px; border-radius: 8px; border: 1px solid #8886; }
      input, select { width: 100%; } button { margin-top: 20px; cursor: pointer; }
      .hint { color: #888; font-size: 13px; margin: 4px 0 0; }
    </style></head>
    <body><h1>${title}</h1>${body}</body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  )
}

function getCookie(request: Request, name: string) {
  return request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

function randomString() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

async function sha256Base64Url(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  )
  return base64Url(new Uint8Array(digest))
}

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}

export function escape(value: string) {
  return value.replace(
    /[&<>"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]!,
  )
}

// AES-GCM with a key derived from the client secret, so the cookie can't be
// read or forged without it
async function getCookieKey(env: OAuthEnv) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`session:${env.CLOUDFLARE_CLIENT_SECRET}`),
  )
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ])
}

async function encrypt(env: OAuthEnv, value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await getCookieKey(env),
    new TextEncoder().encode(value),
  )
  return `${base64Url(iv)}.${base64Url(new Uint8Array(ciphertext))}`
}

async function decrypt(env: OAuthEnv, value: string) {
  const [iv, ciphertext] = value.split(".").map(fromBase64Url)
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    await getCookieKey(env),
    ciphertext,
  )
  return new TextDecoder().decode(plaintext)
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
}
