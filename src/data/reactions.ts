import { orpcClient } from "@/lib/orpc"
import { useMutation, type InfiniteData } from "@tanstack/react-query"
import type { MessagesPage } from "./messages"
import { queryClient } from "./queryClient"
import { applyMessageUpdatedToCache } from "./realtimeCache"
import type { EnrichedMessage } from "./types"

// Offered when long-pressing a message
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "🎉", "👀", "🙏"]

// Adds or removes the current user's reaction, shown right away
export function useToggleReaction() {
  return useMutation({
    mutationFn: (input: { messageId: string; emoji: string }) =>
      orpcClient.toggleMessageReaction(input),
    onMutate: ({ messageId, emoji }) => toggleReactionInCache(messageId, emoji),
    onSuccess: (message) => applyMessageUpdatedToCache(queryClient, message),
    onError: () => queryClient.invalidateQueries({ queryKey: ["messages"] }),
  })
}

function toggleReactionInCache(messageId: string, emoji: string) {
  const toggle = (message: EnrichedMessage): EnrichedMessage => {
    if (message.id !== messageId) return message
    const existing = message.reactions.find(
      (reaction) => reaction.emoji === emoji,
    )
    if (!existing) {
      return {
        ...message,
        reactions: [
          ...message.reactions,
          { emoji, count: 1, reactedByCurrentUser: true },
        ],
      }
    }
    const count = existing.count + (existing.reactedByCurrentUser ? -1 : 1)
    return {
      ...message,
      reactions: message.reactions
        .map((reaction) =>
          reaction === existing
            ? {
                ...reaction,
                count,
                reactedByCurrentUser: !reaction.reactedByCurrentUser,
              }
            : reaction,
        )
        .filter((reaction) => reaction.count > 0),
    }
  }

  // Conversation messages are paged, thread messages a plain list
  queryClient.setQueriesData<
    InfiniteData<MessagesPage, string | undefined> | EnrichedMessage[]
  >({ queryKey: ["messages"] }, (data) => {
    if (!data) return data
    if (Array.isArray(data)) return data.map(toggle)
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        messages: page.messages.map(toggle),
      })),
    }
  })
}
