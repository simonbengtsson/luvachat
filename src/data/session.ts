import { orpcClient } from "@/lib/orpc"
import { useQuery } from "@tanstack/react-query"

// Workspace info and the signed-in user, loaded by the app layout
export function useSidebarSession() {
  return useQuery({
    queryKey: ["sidebar-session"],
    queryFn: () => orpcClient.getSidebarSession(),
  })
}
