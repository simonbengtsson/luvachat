import { MessageRow, type MessageListProps } from "@/components/message-row"
import { useMembersById } from "@/data/members"
import { LegendList } from "@legendapp/list/react-native"
import { View } from "react-native"

// Chat list with the newest message at the bottom and the composer below it.
// The native version also moves with the keyboard.
export function MessageList({
  messages,
  threadRootId,
  onStartReached,
  onPressThread,
  composer,
}: MessageListProps) {
  const membersById = useMembersById()

  return (
    <View className="flex-1">
      <LegendList
        data={messages}
        keyExtractor={(message) => message.id}
        estimatedItemSize={60}
        style={{ flex: 1 }}
        recycleItems={false}
        alignItemsAtEnd
        initialScrollAtEnd
        maintainScrollAtEnd
        maintainVisibleContentPosition
        onStartReached={onStartReached}
        renderItem={({ index }) => (
          <MessageRow
            messages={messages}
            index={index}
            threadRootId={threadRootId}
            membersById={membersById}
            onPressThread={onPressThread}
          />
        )}
      />
      <View className="pb-2">{composer}</View>
    </View>
  )
}
