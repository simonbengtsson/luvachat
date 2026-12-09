import { MessageComposer } from "@/components/message-composer"
import { MessageItem } from "@/components/message-item"
import {
  conversationQueryOptions,
  conversationsQueryOptions,
  getConversationDisplayName,
} from "@/data/conversations"
import { useMembersById, useSession } from "@/data/members"
import { messagesInfiniteQueryOptions } from "@/data/messages"
import { queryClient } from "@/data/queryClient"
import {
  applyMessageCreatedToCache,
  markConversationViewedInCache,
} from "@/data/realtimeCache"
import { orpcClient } from "@/lib/orpc"
import { LegendList } from "@legendapp/list/react-native"
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query"
import { Stack, useLocalSearchParams } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import { useEffect } from "react"
import { KeyboardAvoidingView, Platform } from "react-native"

// Messages within this window from the same author are grouped together
const GROUP_WINDOW_MS = 5 * 60 * 1000

export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>()
  const headerHeight = useHeaderHeight()
  const { data: session } = useSession()
  const membersById = useMembersById()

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
    mutationFn: (content: string) =>
      orpcClient.sendMessage({
        conversationId,
        content,
        tiptapJson: null,
        attachments: [],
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
    markConversationViewedInCache(
      queryClient,
      conversationId,
      latestMessage.createdAt,
    )
    void orpcClient.markConversationViewed({ conversationId })
  }, [conversationId, conversation, latestMessage])

  const name =
    conversation && session
      ? getConversationDisplayName(conversation, session.id, membersById)
      : ""
  const title = conversation?.type === "channel" ? `# ${name}` : name

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen options={{ title }} />
      <LegendList
        data={messages}
        keyExtractor={(message) => message.id}
        estimatedItemSize={60}
        alignItemsAtEnd
        initialScrollAtEnd
        maintainScrollAtEnd
        maintainVisibleContentPosition
        onStartReached={() => {
          if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
            void messagesQuery.fetchNextPage()
          }
        }}
        renderItem={({ item, index }) => {
          const previous = messages[index - 1]
          const showHeader =
            !previous ||
            previous.userId !== item.userId ||
            Date.parse(item.createdAt) - Date.parse(previous.createdAt) >
              GROUP_WINDOW_MS
          return (
            <MessageItem
              message={item}
              author={membersById.get(item.userId)}
              showHeader={showHeader}
            />
          )
        }}
      />
      <MessageComposer
        placeholder={title ? `Message ${title}` : "Message"}
        onSend={sendMessage.mutateAsync}
      />
    </KeyboardAvoidingView>
  )
}
