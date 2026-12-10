import * as AuthSession from "expo-auth-session"

// Experiment: Cloudflare OAuth (public client with PKCE) straight from the app,
// to find out whether Cloudflare accepts a custom scheme redirect URI. Register
// REDIRECT_URI on the OAuth client and set EXPO_PUBLIC_CLOUDFLARE_CLIENT_ID.
// The endpoints are the ones Wrangler uses (not yet in the self-managed docs).
export const CLOUDFLARE_CLIENT_ID = process.env.EXPO_PUBLIC_CLOUDFLARE_CLIENT_ID
export const REDIRECT_URI = AuthSession.makeRedirectUri({
  scheme: "luvachat",
  path: "cloudflare",
})

const discovery = {
  authorizationEndpoint: "https://dash.cloudflare.com/oauth2/auth",
  tokenEndpoint: "https://dash.cloudflare.com/oauth2/token",
}
const SCOPES = ["account.read", "offline_access"]

// Signs in with Cloudflare and lists the accounts the token can access.
// Returns a human readable report of every step.
export async function testCloudflareOAuth(): Promise<string> {
  const clientId = CLOUDFLARE_CLIENT_ID!
  const request = new AuthSession.AuthRequest({
    clientId,
    redirectUri: REDIRECT_URI,
    scopes: SCOPES,
  })
  const result = await request.promptAsync(discovery)
  if (result.type !== "success") {
    return `Authorize: ${result.type}\n${JSON.stringify(result, null, 2)}`
  }

  const token = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code: result.params.code,
      redirectUri: REDIRECT_URI,
      extraParams: { code_verifier: request.codeVerifier! },
    },
    discovery,
  )

  const response = await fetch("https://api.cloudflare.com/client/v4/accounts", {
    headers: { Authorization: `Bearer ${token.accessToken}` },
  })
  const accounts = await response.json()

  return [
    `Redirect accepted: ${REDIRECT_URI}`,
    `Scopes: ${token.scope}`,
    `Expires in: ${token.expiresIn}s, refresh token: ${Boolean(token.refreshToken)}`,
    `GET /accounts (${response.status}):`,
    JSON.stringify(accounts, null, 2),
  ].join("\n")
}
