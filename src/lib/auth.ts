import { File, Paths } from "expo-file-system"
import * as SecureStore from "expo-secure-store"
import * as WebBrowser from "expo-web-browser"
import { useSyncExternalStore } from "react"

// Bearer token auth for the native apps (see auth.web.ts for web)
export type Credentials = { serverUrl: string; token: string | null }

const CREDENTIALS_KEY = "credentials"
const REDIRECT_URI = "luvachat://auth"
const HUB_URL = "https://luvachat.flown.io"

// The iOS keychain survives reinstalls but app files don't, so a missing
// marker means a fresh install that should start signed out
const installMarker = new File(Paths.document, "installed")
const freshInstall = !installMarker.exists
if (freshInstall) {
  SecureStore.deleteItemAsync(CREDENTIALS_KEY)
  installMarker.create()
}
const stored = freshInstall ? null : SecureStore.getItem(CREDENTIALS_KEY)
let credentials: Credentials | null = stored ? JSON.parse(stored) : null
const listeners = new Set<() => void>()

function setCredentials(value: Credentials | null) {
  credentials = value
  listeners.forEach((listener) => listener())
}

export function getCredentials() {
  return credentials
}

export function useCredentials() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getCredentials)
}

// Opens /auth/native in an in-app browser that signs in with the server's
// normal web auth and redirects back with a bearer token.
export async function signIn(serverUrl: string): Promise<boolean> {
  const authUrl = new URL("/auth/native", serverUrl)
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI)
  return openSignIn(authUrl.toString(), authUrl.origin)
}

// Opens the hub (luvaflare), where the user picks or creates a workspace on their
// Cloudflare account. Picking one continues to its /auth/native.
export async function signInWithCloudflare(): Promise<boolean> {
  return openSignIn(`${HUB_URL}/workspaces?client=native`)
}

// fallbackServer is for workspaces that don't send their address back yet
async function openSignIn(
  url: string,
  fallbackServer?: string,
): Promise<boolean> {
  const result = await WebBrowser.openAuthSessionAsync(url, REDIRECT_URI)
  if (result.type !== "success") {
    return false
  }

  const params = new URL(result.url).searchParams
  const value = {
    serverUrl: params.get("server") ?? fallbackServer!,
    token: params.get("token"),
  }
  await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(value))
  setCredentials(value)
  return true
}

export async function clearCredentials() {
  await SecureStore.deleteItemAsync(CREDENTIALS_KEY)
  setCredentials(null)
}
