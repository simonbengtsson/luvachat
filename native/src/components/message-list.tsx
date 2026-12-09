import { MessageRow, type MessageListProps } from "@/components/message-row"
import { useMembersById } from "@/data/members"
import { automaticContentInset } from "@/lib/layout"
import {
  KeyboardAwareLegendList,
  useKeyboardChatComposerInset,
} from "@legendapp/list/keyboard"
import { useRef, type ComponentRef } from "react"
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
  const insets = useSafeAreaInsets()
  const listRef = useRef(null)
  const composerRef = useRef<ComponentRef<typeof View>>(null)
  const { contentInsetEndAdjustment, onComposerLayout } =
    useKeyboardChatComposerInset(listRef, composerRef)
  // iOS already insets the list by the bottom safe area (automatic content
  // inset), so only the composer itself counts there
  const isSafeAreaInset = Platform.OS === "ios"

  return (
    <View className="flex-1">
      <KeyboardAwareLegendList
        ref={listRef}
        data={messages}
        keyExtractor={(message) => message.id}
        estimatedItemSize={60}
        style={{ flex: 1 }}
        recycleItems={false}
        {...automaticContentInset}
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
          />
        )}
      />
      <KeyboardStickyView
        className="absolute inset-x-0 bottom-0"
        offset={{ opened: insets.bottom }}
      >
        <View
          ref={isSafeAreaInset ? undefined : composerRef}
          onLayout={isSafeAreaInset ? undefined : onComposerLayout}
          className="bg-background"
        >
          <View
            ref={isSafeAreaInset ? composerRef : undefined}
            onLayout={isSafeAreaInset ? onComposerLayout : undefined}
            className="pb-2"
          >
            {composer}
          </View>
          <View style={{ height: insets.bottom }} />
        </View>
      </KeyboardStickyView>
    </View>
  )
}
