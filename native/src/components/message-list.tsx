import { MessageItem } from "@/components/message-item"
import { useMembersById } from "@/data/members"
import type { EnrichedMessage } from "@/data/types"
import { automaticContentInset } from "@/lib/layout"
import { LegendList } from "@legendapp/list/react-native"
import { Text, View } from "react-native"

// Messages within this window from the same author are grouped together
const GROUP_WINDOW_MS = 5 * 60 * 1000

// Chat list with the newest message at the bottom. In a thread, pass the
// root message id to show it with a divider before the replies.
export function MessageList({
  messages,
  threadRootId,
  onStartReached,
  onPressThread,
}: {
  messages: EnrichedMessage[]
  threadRootId?: string
  onStartReached?: () => void
  onPressThread?: (message: EnrichedMessage) => void
}) {
  const membersById = useMembersById()

  return (
    <LegendList
      data={messages}
      keyExtractor={(message) => message.id}
      estimatedItemSize={60}
      style={{ flex: 1 }}
      recycleItems={false}
      {...automaticContentInset}
      alignItemsAtEnd
      initialScrollAtEnd
      maintainScrollAtEnd
      maintainVisibleContentPosition
      onStartReached={onStartReached}
      renderItem={({ item, index }) => {
        const previous = messages[index - 1]
        const showHeader =
          !previous ||
          previous.id === threadRootId ||
          previous.userId !== item.userId ||
          Date.parse(item.createdAt) - Date.parse(previous.createdAt) >
            GROUP_WINDOW_MS
        const isThreadRoot = item.id === threadRootId

        return (
          <View>
            <MessageItem
              message={item}
              author={membersById.get(item.userId)}
              showHeader={showHeader}
              onPressThread={
                onPressThread && !isThreadRoot
                  ? () => onPressThread(item)
                  : undefined
              }
            />
            {isThreadRoot && (
              <View className="mx-4 mt-2 flex-row items-center gap-3">
                <Text className="text-xs text-muted-foreground">
                  {item.threadReplyCount}{" "}
                  {item.threadReplyCount === 1 ? "reply" : "replies"}
                </Text>
                <View className="h-px flex-1 bg-border" />
              </View>
            )}
          </View>
        )
      }}
    />
  )
}
