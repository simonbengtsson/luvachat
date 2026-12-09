import { router } from "expo-router"

// Opens the thread when the message is in one, otherwise the conversation
export function openConversationOrThread(
  conversationId: string,
  threadRootMessageId?: string | null,
) {
  if (threadRootMessageId) {
    router.push({
      pathname: "/c/[conversationId]/thread/[messageId]",
      params: { conversationId, messageId: threadRootMessageId },
    })
  } else {
    router.push({ pathname: "/c/[conversationId]", params: { conversationId } })
  }
}
