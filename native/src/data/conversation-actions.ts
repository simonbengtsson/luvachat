import { orpcClient } from "@/lib/orpc"
import { useMutation } from "@tanstack/react-query"
import { router } from "expo-router"
import { conversationQueryKey, conversationsQueryKey } from "./conversations"
import { queryClient } from "./queryClient"
import type { EnrichedConversation } from "./types"

// Channel names are lowercase letters and digits, like on the web
export function sanitizeChannelName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "")
}

export function useCreateChannel() {
  return useMutation({
    mutationFn: (name: string) => orpcClient.createConversation({ name }),
    onSuccess: async (conversation) => {
      await queryClient.invalidateQueries({ queryKey: conversationsQueryKey })
      router.replace({
        pathname: "/c/[conversationId]",
        params: { conversationId: conversation.id },
      })
    },
  })
}

export function useSetNotificationLevel(conversationId: string) {
  return useMutation({
    mutationFn: (notificationLevel: EnrichedConversation["notificationLevel"]) =>
      orpcClient.setConversationNotificationLevel({
        conversationId,
        notificationLevel,
      }),
    onMutate: (notificationLevel) =>
      updateConversationInCache(conversationId, { notificationLevel }),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: conversationsQueryKey }),
  })
}

export function useDeleteConversation(conversationId: string) {
  return useMutation({
    mutationFn: () => orpcClient.deleteConversation({ conversationId }),
    onSuccess: () => {
      queryClient.setQueryData<EnrichedConversation[]>(
        conversationsQueryKey,
        (conversations) =>
          conversations?.filter((conversation) => conversation.id !== conversationId),
      )
      queryClient.removeQueries({ queryKey: conversationQueryKey(conversationId) })
      // Root and thread messages
      queryClient.removeQueries({ queryKey: ["messages", conversationId] })
      // Back to the sidebar on mobile, the first conversation on wide screens
      if (router.canDismiss()) router.dismissAll()
      else router.replace("/")
    },
  })
}

function updateConversationInCache(
  conversationId: string,
  changes: Partial<EnrichedConversation>,
) {
  queryClient.setQueryData<EnrichedConversation[]>(
    conversationsQueryKey,
    (conversations) =>
      conversations?.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, ...changes }
          : conversation,
      ),
  )
  queryClient.setQueryData<EnrichedConversation | null>(
    conversationQueryKey(conversationId),
    (conversation) => conversation && { ...conversation, ...changes },
  )
}
