import { MessageActions } from "@/components/message-actions"
import { MessageRow, type MessageListProps } from "@/components/message-row"
import type { EnrichedMessage } from "@/data/types"
import { useMembersById } from "@/data/members"
import {
  KeyboardAwareLegendList,
  useKeyboardChatComposerInset,
} from "@legendapp/list/keyboard"
import { useRef, useState, type ComponentRef } from "react"
import { useHeaderHeight } from "expo-router/react-navigation"
import { Platform, View } from "react-native"
import { KeyboardStickyView } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Chat list with the newest message at the bottom. The composer floats over
// the end of the list and moves with the keyboard (react-native-keyboard-
// controller), and the list keeps the latest messages above it.
export function MessageList({
  messages,
  threadRootId,
  onStartReached,
  onPressThread,
  composer,
}: MessageListProps) {
  const membersById = useMembersById()
  // Long-pressed message, whose reactions sheet is open
  const [actionMessage, setActionMessage] = useState<EnrichedMessage | null>(
    null,
  )
  const insets = useSafeAreaInsets()
  const listRef = useRef(null)
  const composerRef = useRef<ComponentRef<typeof View>>(null)
  // Seeded with the composer's usual height (input, format bar, padding) so
  // the first scroll to the end clears it before it's measured
  const { contentInsetEndAdjustment, onComposerLayout } =
    useKeyboardChatComposerInset(listRef, composerRef, 96 + insets.bottom + 8)
  const headerHeight = useHeaderHeight()

  return (
    // The list doesn't use the automatic content inset (see AGENTS.md): it
    // adds the header and safe area on top of the space the keyboard-aware list
    // reserves, giving extra scroll room and hiding the last message. So start
    // below the header (iOS screens extend under it, 0 on wide screens) and
    // reserve the composer's full height at the end.
    <View
      className="flex-1"
      style={{ paddingTop: Platform.OS === "ios" ? headerHeight : 0 }}
    >
      <KeyboardAwareLegendList
        ref={listRef}
        data={messages}
        keyExtractor={(message) => message.id}
        estimatedItemSize={60}
        style={{ flex: 1 }}
        recycleItems={false}
        contentInsetAdjustmentBehavior="never"
        contentInsetEndAdjustment={contentInsetEndAdjustment}
        // The safe area below the composer is covered by the keyboard
        keyboardOffset={insets.bottom}
        alignItemsAtEnd
        initialScrollAtEnd
        maintainScrollAtEnd
        maintainVisibleContentPosition
        keyboardDismissMode="interactive"
        onStartReached={onStartReached}
        renderItem={({ index }) => (
          <MessageRow
            messages={messages}
            index={index}
            threadRootId={threadRootId}
            membersById={membersById}
            onPressThread={onPressThread}
            onLongPress={setActionMessage}
          />
        )}
      />
      <KeyboardStickyView
        className="absolute inset-x-0 bottom-0"
        offset={{ opened: insets.bottom }}
      >
        <View
          ref={composerRef}
          onLayout={onComposerLayout}
          className="bg-background"
          style={{ paddingBottom: insets.bottom + 8 }}
        >
          {composer}
        </View>
      </KeyboardStickyView>
      <MessageActions
        message={actionMessage}
        onClose={() => setActionMessage(null)}
      />
    </View>
  )
}
