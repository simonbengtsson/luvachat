import { getHubUrl, type HubEnv } from "./hub"
import type { DevicePushTokenRecord } from "./schema"

// Optional secrets for sending directly to APNs, for example from a fork that
// publishes its own build of the app. Without them pushes relay through the hub
// (luvaflare), which can only sign for the published Luvachat app.
export type ApnsSecrets = {
  // APNs auth key from the Apple Developer portal (Keys → Apple Push Notifications service)
  APNS_KEY_ID?: string
  APNS_TEAM_ID?: string
  // Contents of the .p8 file
  APNS_PRIVATE_KEY?: string
  // Bundle identifier of your build of the app (ios.bundleIdentifier in app.json)
  APNS_TOPIC?: string
}

// Bundle identifier of the published app
const DEFAULT_APNS_TOPIC = "com.luvabase.luvachat"

export type ApnsPayload = {
  title: string
  body: string
  // App path to open when the notification is tapped
  url: string
  // Notifications of one conversation are grouped together
  threadId: string
}

// "disabled" means the token is no longer valid (the app was uninstalled)
export type ApnsSendStatus = "sent" | "disabled" | "failed" | "skipped"

export type ApnsEnv = ApnsSecrets & HubEnv

type ApnsToken = Pick<DevicePushTokenRecord, "token" | "environment">

// Sends directly when the APNs secrets are set, otherwise through the hub
export async function deliverApnsNotification(
  env: ApnsEnv,
  token: ApnsToken,
  payload: ApnsPayload,
): Promise<ApnsSendStatus> {
  if (env.APNS_KEY_ID && env.APNS_TEAM_ID && env.APNS_PRIVATE_KEY) {
    return sendApnsNotification(env, token, payload)
  }

  const response = await fetch(
    new URL("/luvachat/push/apns", getHubUrl(env)),
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, payload }),
    },
  )
  if (!response.ok) {
    console.error("[push] Hub rejected notification", {
      status: response.status,
    })
    return "failed"
  }
  const { status } = (await response.json()) as { status: ApnsSendStatus }
  return status
}

let cachedJwt: { value: string; createdAt: number } | null = null

export async function sendApnsNotification(
  secrets: ApnsSecrets,
  token: ApnsToken,
  payload: ApnsPayload,
): Promise<ApnsSendStatus> {
  if (!secrets.APNS_KEY_ID || !secrets.APNS_TEAM_ID || !secrets.APNS_PRIVATE_KEY) {
    return "skipped"
  }

  const host =
    token.environment === "development"
      ? "api.sandbox.push.apple.com"
      : "api.push.apple.com"
  const response = await fetch(`https://${host}/3/device/${token.token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${await getApnsJwt(secrets as Required<ApnsSecrets>)}`,
      "apns-topic": secrets.APNS_TOPIC ?? DEFAULT_APNS_TOPIC,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      aps: {
        alert: { title: payload.title, body: payload.body },
        sound: "default",
        "thread-id": payload.threadId,
      },
      url: payload.url,
    }),
  })

  if (response.ok) {
    return "sent"
  }

  const { reason } = (await response.json().catch(() => ({}))) as {
    reason?: string
  }

  if (
    response.status === 410 ||
    reason === "BadDeviceToken" ||
    reason === "Unregistered"
  ) {
    return "disabled"
  }

  if (reason === "ExpiredProviderToken") {
    cachedJwt = null
  }

  console.error("[push] APNs rejected notification", {
    status: response.status,
    reason,
  })
  return "failed"
}

// Apple wants the signing token reused, and refreshed at most every 20 and at
// least every 60 minutes
async function getApnsJwt(secrets: Required<ApnsSecrets>) {
  if (cachedJwt && Date.now() - cachedJwt.createdAt < 50 * 60 * 1000) {
    return cachedJwt.value
  }

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(secrets.APNS_PRIVATE_KEY),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  )
  const signingInput = [
    objectToBase64Url({ alg: "ES256", kid: secrets.APNS_KEY_ID }),
    objectToBase64Url({
      iss: secrets.APNS_TEAM_ID,
      iat: Math.floor(Date.now() / 1000),
    }),
  ].join(".")
  // Web Crypto returns the raw 64 byte r||s signature that JWTs use
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(signingInput),
  )

  cachedJwt = {
    value: `${signingInput}.${bytesToBase64Url(new Uint8Array(signature))}`,
    createdAt: Date.now(),
  }
  return cachedJwt.value
}

function pemToBytes(pem: string) {
  // Secrets often store the key with literal "\n" instead of line breaks
  const base64 = pem
    .replace(/\\n/g, "\n")
    .replace(/-----(BEGIN|END) [A-Z ]+-----/g, "")
    .replace(/\s+/g, "")

  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
}

function objectToBase64Url(value: unknown) {
  return bytesToBase64Url(new TextEncoder().encode(JSON.stringify(value)))
}

function bytesToBase64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}
