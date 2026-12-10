import { MessageComposer } from "@/components/message-composer"
import type { AttachmentInput } from "@/lib/attachments"
import { ScreenHeader } from "@/components/screen-header"
import { MessageList } from "@/components/message-list"
import { useConversationTitle } from "@/data/conversations"
import { threadMessagesQueryOptions } from "@/data/messages"
import { queryClient } from "@/data/queryClient"
import { applyMessageCreatedToCache } from "@/data/realtimeCache"
import { markThreadViewed } from "@/data/viewed"
import { orpcClient } from "@/lib/orpc"
import { useMutation, useQuery } from "@tanstack/react-query"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect } from "react"
import { View } from "react-native"

// Thread replies (the web app's c/$id/reply). The root message comes first.
// Keeps the sidebar visible on wide screens when the page fails to load
export { ErrorBoundary } from "@/components/error-boundary"

export default function ThreadScreen() {
  const { conversationId, messageId } = useLocalSearchParams<{
    conversationId: string
    messageId: string
  }>()
  const conversationTitle = useConversationTitle()(conversationId)

  const { data: messages = [] } = useQuery(
    threadMessagesQueryOptions(conversationId, messageId),
  )

  const sendReply = useMutation({
    mutationFn: ({
      enrichedHtml,
      attachments,
    }: {
      enrichedHtml: string
      attachments: AttachmentInput[]
    }) =>
      orpcClient.sendMessage({
        conversationId,
        threadRootMessageId: messageId,
        enrichedHtml,
        attachments,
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
    <View className="flex-1">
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
      <MessageList
        messages={messages}
        threadRootId={messageId}
        composer={
          <MessageComposer
            placeholder="Reply in thread"
            onSend={(enrichedHtml, attachments) =>
              sendReply.mutateAsync({ enrichedHtml, attachments })
            }
          />
        }
      />
    </View>
  )
}
