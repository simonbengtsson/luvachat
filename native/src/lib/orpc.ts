import type { AppRpcClient } from "../../../src/core/orpcFunctions"
import { createORPCClient } from "@orpc/client"
import { RPCLink } from "@orpc/client/fetch"
import { QueryClient } from "@tanstack/react-query"
import { clearCredentials, getCredentials } from "./auth"

export const queryClient = new QueryClient()

export const orpcClient = createORPCClient<AppRpcClient>(
  new RPCLink({
    url: () => new URL("/sync/orpc", getCredentials()!.serverUrl).toString(),
    headers: (): Record<string, string> => {
      const token = getCredentials()!.token
      return token ? { authorization: `Bearer ${token}` } : {}
    },
    fetch: async (request, init) => {
      // Sends the web session cookies when the API is on another origin (dev)
      const response = await fetch(request, { ...init, credentials: "include" })
      // Token was revoked or the member removed, so sign in again
      if (response.status === 401) {
        await clearCredentials()
      }
      return response
    },
  }),
)

export async function signOut() {
  await orpcClient.revokeAuthToken().catch(() => {})
  await clearCredentials()
  queryClient.clear()
}
