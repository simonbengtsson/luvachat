import * as SecureStore from "expo-secure-store"
import * as WebBrowser from "expo-web-browser"
import { useSyncExternalStore } from "react"

// Bearer token auth for the native apps (see auth.web.ts for web)
export type Credentials = { serverUrl: string; token: string | null }

const CREDENTIALS_KEY = "credentials"
const REDIRECT_URI = "luvachat://auth"

const stored = SecureStore.getItem(CREDENTIALS_KEY)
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

  const result = await WebBrowser.openAuthSessionAsync(
    authUrl.toString(),
    REDIRECT_URI,
  )
  if (result.type !== "success") {
    return false
  }

  const token = new URL(result.url).searchParams.get("token")!
  const value = { serverUrl: authUrl.origin, token }
  await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(value))
  setCredentials(value)
  return true
}

export async function clearCredentials() {
  await SecureStore.deleteItemAsync(CREDENTIALS_KEY)
  setCredentials(null)
}
