import {
  ConversationMenu,
  useNativeConversationMenu,
} from "@/components/conversation-menu"
import { MessageComposer } from "@/components/message-composer"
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
import { useIsWideLayout } from "@/lib/layout"
import { router, useLocalSearchParams } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import { useEffect } from "react"
import { KeyboardAvoidingView, Platform } from "react-native"

export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>()
  const headerHeight = useHeaderHeight()
  const isWide = useIsWideLayout()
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
    mutationFn: (enrichedHtml: string) =>
      orpcClient.sendMessage({
        conversationId,
        enrichedHtml,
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
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={isWide ? 0 : headerHeight}
    >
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
      />
      <MessageComposer
        placeholder={title ? `Message ${title}` : "Message"}
        onSend={sendMessage.mutateAsync}
      />
    </KeyboardAvoidingView>
  )
}
