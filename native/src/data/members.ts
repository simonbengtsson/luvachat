import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { orpcClient } from "@/lib/orpc"

export const sessionQueryKey = ["session"] as const
export const workspaceMembersQueryKey = ["workspace-members"] as const

export function useSession() {
  return useQuery({
    queryKey: sessionQueryKey,
    queryFn: () => orpcClient.getSession(),
    staleTime: Infinity,
  })
}

export function useWorkspaceMembers() {
  return useQuery({
    queryKey: workspaceMembersQueryKey,
    queryFn: () => orpcClient.getWorkspaceMembers(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useMembersById() {
  const { data } = useWorkspaceMembers()
  return useMemo(
    () => new Map((data ?? []).map((member) => [member.id, member])),
    [data],
  )
}
