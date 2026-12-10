import type { Credentials } from "./auth"

// On web the app is served by the Luvachat worker and uses its cookie based
// web auth (Luvabase, Cloudflare Access or demo), so there is no token and no
// sign-in screen. EXPO_PUBLIC_API_URL points at the worker in dev
// (see .env.development). Production builds always use the page's own origin,
// since `expo export` can load .env.development too.
const credentials: Credentials = {
  serverUrl:
    (__DEV__ && process.env.EXPO_PUBLIC_API_URL) || window.location.origin,
  token: null,
}

export function getCredentials() {
  return credentials
}

export function useCredentials() {
  return credentials
}

export async function signIn(_serverUrl: string): Promise<boolean> {
  return true
}

// On web, workspaces are picked on luvachat.app before reaching the app
export async function signInWithCloudflare(): Promise<boolean> {
  return true
}

// The web session ended, so reload to let the web auth sign in again
export async function clearCredentials() {
  window.location.reload()
}
