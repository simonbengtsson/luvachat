import {
  ConversationMenu,
  useNativeConversationMenu,
} from "@/components/conversation-menu"
import { MessageComposer } from "@/components/message-composer"
import type { AttachmentInput } from "@/lib/attachments"
import { ScreenHeader } from "@/components/screen-header"
import { MessageList } from "@/components/message-list"
import {
  conversationQueryOptions,
  conversationsQueryOptions,
  useConversationTitle,
} from "@/data/conversations"
import { messagesInfiniteQueryOptions } from "@/data/messages"
import { queryClient } from "@/data/queryClient"
import { applyMessageCreatedToCache } from "@/data/realtimeCache"
import { markConversationViewed } from "@/data/viewed"
import { orpcClient } from "@/lib/orpc"
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect } from "react"
import { View } from "react-native"

// Keeps the sidebar visible on wide screens when the page fails to load
export { ErrorBoundary } from "@/components/error-boundary"

export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>()
  const title = useConversationTitle()(conversationId)
  const isNativeMenu = useNativeConversationMenu()

  const { data: conversation } = useQuery({
    ...conversationQueryOptions(conversationId),
    initialData: () =>
      queryClient
        .getQueryData(conversationsQueryOptions().queryKey)
        ?.find((item) => item.id === conversationId),
  })
  const messagesQuery = useInfiniteQuery(
    messagesInfiniteQueryOptions(conversationId),
  )
  const messages = messagesQuery.data?.messages ?? []

  const sendMessage = useMutation({
    mutationFn: ({
      enrichedHtml,
      attachments,
    }: {
      enrichedHtml: string
      attachments: AttachmentInput[]
    }) =>
      orpcClient.sendMessage({
        conversationId,
        enrichedHtml,
        attachments,
      }),
    onSuccess: (message) => applyMessageCreatedToCache(queryClient, message),
  })

  // Mark as viewed whenever a newer message is shown
  const latestMessage = messages.at(-1)
  useEffect(() => {
    if (!latestMessage || !conversation) return
    if (
      conversation.lastViewedAt &&
      conversation.lastViewedAt >= latestMessage.createdAt
    ) {
      return
    }
    void markConversationViewed(conversationId, latestMessage.createdAt)
  }, [conversationId, conversation, latestMessage])

  return (
    <View className="flex-1">
      <ScreenHeader
        title={title}
        right={
          conversation && !isNativeMenu ? (
            <ConversationMenu conversation={conversation} />
          ) : undefined
        }
      />
      {conversation && isNativeMenu && (
        <ConversationMenu conversation={conversation} />
      )}
      <MessageList
        messages={messages}
        onStartReached={() => {
          if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
            void messagesQuery.fetchNextPage()
          }
        }}
        onPressThread={(message) =>
          router.push({
            pathname: "/c/[conversationId]/thread/[messageId]",
            params: { conversationId, messageId: message.id },
          })
        }
        composer={
          <MessageComposer
            placeholder={title ? `Message ${title}` : "Message"}
            onSend={(enrichedHtml, attachments) =>
              sendMessage.mutateAsync({ enrichedHtml, attachments })
            }
          />
        }
      />
    </View>
  )
}
