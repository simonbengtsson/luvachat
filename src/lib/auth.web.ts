import type { Credentials } from "./auth"

// On web the app is served by the Luvachat worker and uses its cookie based
// web auth (Luvabase, Cloudflare Access or demo), so there is no token and no
// sign-in screen. EXPO_PUBLIC_API_URL points at the worker in dev
// (see .env.development).
const credentials: Credentials = {
  serverUrl: process.env.EXPO_PUBLIC_API_URL ?? window.location.origin,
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

// The web session ended, so reload to let the web auth sign in again
export async function clearCredentials() {
  window.location.reload()
}
