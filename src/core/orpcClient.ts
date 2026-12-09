import { createORPCClient } from "@orpc/client"
import { RPCLink } from "@orpc/client/fetch"
import type { RouterClient } from "@orpc/server"
import type { orpcRouter } from "./orpcFunctions"

type SyncObjectRpcClient = RouterClient<typeof orpcRouter>

// Calls the Durable Object's procedures from the worker (MCP) as a user
export function createServerOrpcClient(
  syncObject: DurableObjectStub,
  userId: string,
) {
  return createORPCClient<SyncObjectRpcClient>(
    new RPCLink({
      url: "https://internal/sync/orpc",
      fetch: (request, init) => {
        const headers = new Headers(request.headers)
        headers.set("x-user-id", userId)

        return syncObject.fetch(
          new Request(request, {
            ...init,
            headers,
          }),
        )
      },
    }),
  )
}
