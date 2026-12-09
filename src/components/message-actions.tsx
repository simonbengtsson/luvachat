import { QUICK_REACTIONS, useToggleReaction } from "@/data/reactions"
import type { EnrichedMessage } from "@/data/types"
import { iconWithClassName } from "@/lib/icons"
import * as Clipboard from "expo-clipboard"
import { CopyIcon } from "lucide-react-native"
import { Modal, Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

iconWithClassName(CopyIcon)

// Sheet shown when long-pressing a message: quick reactions and copy
export function MessageActions({
  message,
  onClose,
}: {
  message: EnrichedMessage | null
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const toggleReaction = useToggleReaction()

  return (
    <Modal
      visible={Boolean(message)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable className="flex-1 justify-end bg-black/30" onPress={onClose}>
        {message && (
          // Taps inside the sheet don't close it
          <Pressable
            className="mx-3 gap-2 rounded-2xl bg-background p-3"
            style={{ marginBottom: insets.bottom + 12 }}
          >
            <View className="flex-row justify-between">
              {QUICK_REACTIONS.map((emoji) => {
                const isReacted = message.reactions.some(
                  (reaction) =>
                    reaction.emoji === emoji && reaction.reactedByCurrentUser,
                )
                return (
                  <Pressable
                    key={emoji}
                    accessibilityLabel={`React with ${emoji}`}
                    onPress={() => {
                      toggleReaction.mutate({ messageId: message.id, emoji })
                      onClose()
                    }}
                    className={
                      isReacted
                        ? "size-12 items-center justify-center rounded-full bg-accent"
                        : "size-12 items-center justify-center rounded-full active:bg-accent"
                    }
                  >
                    <Text className="text-2xl">{emoji}</Text>
                  </Pressable>
                )
              })}
            </View>
            {message.content.length > 0 && (
              <Pressable
                onPress={() => {
                  void Clipboard.setStringAsync(message.content)
                  onClose()
                }}
                className="flex-row items-center gap-3 rounded-lg px-3 py-3 active:bg-accent"
              >
                <CopyIcon size={18} className="text-foreground" />
                <Text className="text-base text-foreground">Copy text</Text>
              </Pressable>
            )}
          </Pressable>
        )}
      </Pressable>
    </Modal>
  )
}
