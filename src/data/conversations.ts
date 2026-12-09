import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query"
import { orpcClient } from "@/lib/orpc"
import { useMembersById, useSession } from "./members"
import type { EnrichedConversation, Member } from "./types"

export const conversationsQueryKey = ["conversations"] as const
export const conversationQueryKey = (conversationId: string) =>
  ["conversation", conversationId] as const

export function conversationsQueryOptions() {
  return queryOptions({
    queryKey: conversationsQueryKey,
    queryFn: () => orpcClient.getConversations(),
  })
}

export function useConversations() {
  return useQuery(conversationsQueryOptions())
}

export function conversationQueryOptions(conversationId: string) {
  return queryOptions({
    queryKey: conversationQueryKey(conversationId),
    queryFn: () => orpcClient.getConversationById({ conversationId }),
  })
}

export function seedConversationQueryCache(
  queryClient: QueryClient,
  conversations: EnrichedConversation[],
) {
  for (const conversation of conversations) {
    queryClient.setQueryData(
      conversationQueryKey(conversation.id),
      conversation,
    )
  }
}

export function isConversationUnread(conversation: EnrichedConversation) {
  return Boolean(
    conversation.lastMessageAt &&
      (!conversation.lastViewedAt ||
        conversation.lastMessageAt > conversation.lastViewedAt),
  )
}

type DisplayConversation = Pick<
  EnrichedConversation,
  "id" | "type" | "name" | "memberIds"
>

export function getConversationDisplayName(
  conversation: DisplayConversation,
  currentUserId: string,
  membersById: Map<string, Member>,
): string {
  if (conversation.type === "direct") {
    const otherMemberId = conversation.memberIds.find(
      (memberId) => memberId !== currentUserId,
    )
    if (!otherMemberId) {
      return conversation.name ?? conversation.id
    }
    return membersById.get(otherMemberId)?.name ?? otherMemberId
  }

  if (conversation.type === "group") {
    const participantIds = conversation.memberIds.filter(
      (memberId) => memberId !== currentUserId,
    )
    if (participantIds.length === 0) {
      return conversation.name ?? conversation.id
    }
    return participantIds
      .map((memberId) => membersById.get(memberId)?.name ?? memberId)
      .join(", ")
  }

  return conversation.name ?? conversation.id
}

// Returns a function giving a conversation's title, e.g. "# general" or a name
export function useConversationTitle() {
  const { data: conversations } = useConversations()
  const { data: session } = useSession()
  const membersById = useMembersById()

  return (conversationId: string) => {
    const conversation = conversations?.find((item) => item.id === conversationId)
    if (!conversation || !session) return ""
    const name = getConversationDisplayName(conversation, session.id, membersById)
    return conversation.type === "channel" ? `# ${name}` : name
  }
}
