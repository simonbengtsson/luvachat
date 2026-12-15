import { ORPCError } from "@orpc/server"
import type { Member } from "luvabase/runtime"
import { AppError } from "./appError"
import type { User } from "./schema"

export type CloudflareAccessSession = {
  id: string
  name: string
  imageUrl: string | null
}

export type CloudflareAccessEnv = Cloudflare.Env & {
  CF_ACCESS_AUD?: string
  CF_ACCESS_JWKS_URL?: string
  // Set by the hub, for links to the account on its Members page
  CF_ACCOUNT_ID?: string
}

function createCloudflareAccessSetupError(): AppError {
  return new AppError({
    action: {
      href: "https://github.com/simonbengtsson/luvachat#cloudflare",
      label: "Read more",
    },
    message:
      "Cloudflare Access is configured, but required environment variables are missing or invalid.",
    title: "Cloudflare Access setup needed",
  })
}

type CloudflareAccessJwtHeader = {
  alg?: string
  kid?: string
}

type CloudflareAccessJwtPayload = {
  aud?: string | string[]
  email?: string
  exp?: number
  iat?: number
  iss?: string
  name?: string
  nbf?: number
  picture?: string
  sub?: string
}


type CloudflareAccessJwk = JsonWebKey & {
  kid?: string
}

type Jwks = {
  keys?: CloudflareAccessJwk[]
}

const jwksCache = new Map<string, Promise<Jwks>>()

export function hasCloudflareAccessConfig(
  request: Request,
  env: CloudflareAccessEnv | undefined,
): boolean {
  // The env check also covers requests that bypass Access (e.g. native
  // clients using bearer tokens) so they never fall back to demo mode.
  return Boolean(
    request.headers.get("cf-access-jwt-assertion") || env?.CF_ACCESS_AUD,
  )
}

// Access decides who may sign in, so any valid Access JWT is a member. Users
// are recorded on first sign-in, keyed by the JWT sub.
export async function getCloudflareAccessSession(
  request: Request,
  env: CloudflareAccessEnv,
): Promise<CloudflareAccessSession> {
  validateCloudflareAccessSettings(env)

  // /sync and /files bypass Access (so native bearer tokens get through), so
  // there the web app's Access session only arrives as the cookie
  const token =
    request.headers.get("cf-access-jwt-assertion") ??
    request.headers.get("cookie")?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1]
  if (!token) {
    throw new ORPCError("UNAUTHORIZED")
  }

  const payload = await verifyCloudflareAccessJwt(token, env)
  const user = await env.SyncObject.getByName("workspace").signInUser({
    id: payload.sub!,
    email: payload.email!,
    name: payload.name || null,
    imageUrl: payload.picture || null,
  })
  const { id, name, imageUrl } = toMember(user)
  return { id, name, imageUrl }
}

export async function getCloudflareAccessMembers(
  env: CloudflareAccessEnv,
): Promise<Member[]> {
  const users = await env.SyncObject.getByName("workspace").getUsers()
  return users.map(toMember)
}

function toMember(user: User): Member {
  return {
    id: user.id,
    type: "user",
    role: "member",
    name: user.name ?? user.email,
    imageUrl: user.imageUrl,
  }
}

function validateCloudflareAccessSettings(env: CloudflareAccessEnv): void {
  if (!env.CF_ACCESS_AUD) {
    throw createCloudflareAccessSetupError()
  }

  getCloudflareAccessJwksUrl(env)
}

async function verifyCloudflareAccessJwt(
  token: string,
  env: CloudflareAccessEnv,
): Promise<CloudflareAccessJwtPayload> {
  const [encodedHeader, encodedPayload, encodedSignature] = token.split(".")
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    throw new Error("Invalid Cloudflare Access JWT")
  }

  const header = decodeJwtPart<CloudflareAccessJwtHeader>(encodedHeader)
  const payload = decodeJwtPart<CloudflareAccessJwtPayload>(encodedPayload)
  const jwksUrl = getCloudflareAccessJwksUrl(env)
  const issuer = new URL(jwksUrl).origin
  const audience = env.CF_ACCESS_AUD!

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Cloudflare Access JWT")
  }

  if (payload.iss !== issuer || !hasAudience(payload.aud, audience)) {
    throw new Error("Invalid Cloudflare Access JWT claims")
  }

  const now = Math.floor(Date.now() / 1000)
  if (
    (typeof payload.nbf === "number" && payload.nbf > now) ||
    (typeof payload.exp === "number" && payload.exp <= now)
  ) {
    throw new Error("Expired Cloudflare Access JWT")
  }

  const jwks = await getCloudflareAccessJwks(jwksUrl)
  const jwk = jwks.keys?.find((key) => key.kid === header.kid)
  if (!jwk) {
    throw new Error("Unknown Cloudflare Access JWT key")
  }

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  )
  const verified = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBase64Url(encodedSignature),
    encodeUtf8(`${encodedHeader}.${encodedPayload}`),
  )

  if (!verified) {
    throw new Error("Invalid Cloudflare Access JWT signature")
  }

  if (!payload.email || !payload.sub) {
    throw new Error("Cloudflare Access JWT is missing user identity")
  }

  return payload
}

function getCloudflareAccessJwks(jwksUrl: string): Promise<Jwks> {
  const existing = jwksCache.get(jwksUrl)
  if (existing) {
    return existing
  }

  const request = fetch(jwksUrl)
    .then(async (response) => {
      if (!response.ok) {
        throw createCloudflareAccessSetupError()
      }

      const jwks = (await response.json()) as Jwks
      if (!Array.isArray(jwks.keys)) {
        throw createCloudflareAccessSetupError()
      }

      return jwks
    })
    .catch((error: unknown) => {
      if (error instanceof AppError) {
        throw error
      }

      throw createCloudflareAccessSetupError()
    })
  jwksCache.set(jwksUrl, request)
  return request
}

function getCloudflareAccessJwksUrl(env: CloudflareAccessEnv): string {
  const jwksUrl = env.CF_ACCESS_JWKS_URL
  if (!jwksUrl) {
    throw createCloudflareAccessSetupError()
  }

  try {
    return new URL(jwksUrl).toString()
  } catch {
    throw createCloudflareAccessSetupError()
  }
}

function hasAudience(
  tokenAudience: CloudflareAccessJwtPayload["aud"],
  expectedAudience: string,
): boolean {
  return Array.isArray(tokenAudience)
    ? tokenAudience.includes(expectedAudience)
    : tokenAudience === expectedAudience
}

function decodeJwtPart<T>(part: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(part))) as T
}

function decodeBase64Url(value: string): ArrayBuffer {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/")
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  )
  const raw = atob(padded)
  const bytes = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index)
  }
  return toArrayBuffer(bytes)
}

function encodeUtf8(value: string): ArrayBuffer {
  return toArrayBuffer(new TextEncoder().encode(value))
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return buffer
}
