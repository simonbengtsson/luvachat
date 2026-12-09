import { MessageComposer } from "@/components/message-composer"
import { ScreenHeader } from "@/components/screen-header"
import { MessageList } from "@/components/message-list"
import { useConversationTitle } from "@/data/conversations"
import { threadMessagesQueryOptions } from "@/data/messages"
import { queryClient } from "@/data/queryClient"
import { applyMessageCreatedToCache } from "@/data/realtimeCache"
import { markThreadViewed } from "@/data/viewed"
import { orpcClient } from "@/lib/orpc"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useIsWideLayout } from "@/lib/layout"
import { router, useLocalSearchParams } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import { useEffect } from "react"
import { KeyboardAvoidingView, Platform } from "react-native"

// Thread replies (the web app's c/$id/reply). The root message comes first.
export default function ThreadScreen() {
  const { conversationId, messageId } = useLocalSearchParams<{
    conversationId: string
    messageId: string
  }>()
  const headerHeight = useHeaderHeight()
  const isWide = useIsWideLayout()
  const conversationTitle = useConversationTitle()(conversationId)

  const { data: messages = [] } = useQuery(
    threadMessagesQueryOptions(conversationId, messageId),
  )

  const sendReply = useMutation({
    mutationFn: (content: string) =>
      orpcClient.sendMessage({
        conversationId,
        threadRootMessageId: messageId,
        content,
        tiptapJson: null,
        attachments: [],
      }),
    onSuccess: (message) => applyMessageCreatedToCache(queryClient, message),
  })

  // Mark the thread as viewed when opened and whenever a new reply arrives
  const latestMessageId = messages.at(-1)?.id
  useEffect(() => {
    if (latestMessageId) {
      void markThreadViewed(conversationId, messageId)
    }
  }, [conversationId, messageId, latestMessageId])

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={isWide ? 0 : headerHeight}
    >
      <ScreenHeader
        title={conversationTitle ? `Thread in ${conversationTitle}` : "Thread"}
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace({
                pathname: "/c/[conversationId]",
                params: { conversationId },
              })
        }
      />
      <MessageList messages={messages} threadRootId={messageId} />
      <MessageComposer placeholder="Reply in thread" onSend={sendReply.mutateAsync} />
    </KeyboardAvoidingView>
  )
}
