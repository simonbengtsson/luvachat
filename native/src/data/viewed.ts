import { orpcClient } from "@/lib/orpc"
import { activityQueryKey } from "./activity"
import { queryClient } from "./queryClient"
import {
  markConversationViewedInCache,
  markThreadViewedInCache,
} from "./realtimeCache"
import { threadsQueryKey } from "./threads"

// Read state also drives the unread threads and activity badges
function refreshUnreadLists() {
  void queryClient.invalidateQueries({ queryKey: activityQueryKey })
  void queryClient.invalidateQueries({ queryKey: threadsQueryKey })
}

export async function markConversationViewed(
  conversationId: string,
  lastViewedAt: string,
) {
  markConversationViewedInCache(queryClient, conversationId, lastViewedAt)
  await orpcClient.markConversationViewed({ conversationId })
  refreshUnreadLists()
}

export async function markThreadViewed(
  conversationId: string,
  threadRootMessageId: string,
) {
  markThreadViewedInCache(queryClient, threadRootMessageId)
  await orpcClient.markThreadViewed({ conversationId, threadRootMessageId })
  refreshUnreadLists()
}
