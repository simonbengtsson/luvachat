// Only custom-scheme redirects so tokens can't be sent to arbitrary websites.
export const NATIVE_AUTH_REDIRECT_PREFIX = "luvachat://"

export function generateAuthToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "")
}

export async function hashAuthToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  )
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
}

export function getBearerToken(request: Request): string | null {
  const match = request.headers.get("authorization")?.match(/^Bearer (.+)$/)
  // Access Managed OAuth tokens (MCP clients) are checked by Access, which
  // passes the user on as an Access JWT instead
  if (!match || match[1].startsWith("oauth:")) {
    return null
  }
  return match[1]
}
