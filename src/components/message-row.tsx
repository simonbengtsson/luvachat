import { MessageItem } from "@/components/message-item"
import type { EnrichedMessage, Member } from "@/data/types"
import { Text, View } from "react-native"

// Messages within this window from the same author are grouped together
const GROUP_WINDOW_MS = 5 * 60 * 1000

export type MessageListProps = {
  messages: EnrichedMessage[]
  // In a thread, the root message is shown first with a divider before the replies
  threadRootId?: string
  onStartReached?: () => void
  onPressThread?: (message: EnrichedMessage) => void
  // Pinned below the list, above the keyboard
  composer: React.ReactNode
}

// One row of the message list, shared by the native and web lists
export function MessageRow({
  messages,
  index,
  threadRootId,
  membersById,
  onPressThread,
  onLongPress,
}: {
  messages: EnrichedMessage[]
  index: number
  threadRootId?: string
  membersById: Map<string, Member>
  onPressThread?: (message: EnrichedMessage) => void
  // Opens the reactions sheet on mobile
  onLongPress?: (message: EnrichedMessage) => void
}) {
  const item = messages[index]!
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
        onLongPress={onLongPress && (() => onLongPress(item))}
        onPressThread={
          onPressThread && !isThreadRoot ? () => onPressThread(item) : undefined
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
}
