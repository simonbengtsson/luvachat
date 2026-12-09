import { QUICK_REACTIONS, useToggleReaction } from "@/data/reactions"
import type { EnrichedMessage } from "@/data/types"
import { iconWithClassName } from "@/lib/icons"
import { SmilePlusIcon } from "lucide-react-native"
import { useRef, useState, type ComponentRef } from "react"
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native"

iconWithClassName(SmilePlusIcon)

// Shown on a hovered message on web: opens the quick reactions next to it.
// Mobile opens them by long-pressing the message instead.
export function ReactionHoverButton({
  message,
  onOpenChange,
}: {
  message: EnrichedMessage
  // The message keeps showing the button while the reactions are open
  onOpenChange: (isOpen: boolean) => void
}) {
  const buttonRef = useRef<ComponentRef<typeof Pressable>>(null)
  const [position, setPosition] = useState<{ top: number; right: number }>()
  const { width } = useWindowDimensions()
  const toggleReaction = useToggleReaction()

  const close = () => {
    setPosition(undefined)
    onOpenChange(false)
  }

  return (
    <>
      <Pressable
        ref={buttonRef}
        accessibilityLabel="Add reaction"
        onPress={() =>
          buttonRef.current?.measureInWindow((x, y, buttonWidth, height) => {
            setPosition({ top: y + height + 4, right: width - x - buttonWidth })
            onOpenChange(true)
          })
        }
        className="rounded-md border border-border bg-background p-1.5 shadow-sm web:hover:bg-accent"
      >
        <SmilePlusIcon size={16} className="text-muted-foreground" />
      </Pressable>
      <Modal visible={Boolean(position)} transparent onRequestClose={close}>
        <Pressable className="flex-1" onPress={close}>
          <View
            className="absolute flex-row gap-0.5 rounded-lg border border-border bg-background p-1 shadow-lg"
            style={position}
          >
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
                    close()
                  }}
                  className={
                    isReacted
                      ? "size-9 items-center justify-center rounded-md bg-accent"
                      : "size-9 items-center justify-center rounded-md web:hover:bg-accent"
                  }
                >
                  <Text className="text-xl">{emoji}</Text>
                </Pressable>
              )
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  )
}
