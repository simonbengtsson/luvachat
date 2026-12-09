import { iconWithClassName } from "@/lib/icons"
import { useKeyboardVisible } from "@/lib/use-keyboard-visible"
import { cn } from "@/lib/utils"
import { SendHorizontalIcon } from "lucide-react-native"
import { useState } from "react"
import { Platform, Pressable, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

iconWithClassName(SendHorizontalIcon)

// Plain text composer. Rich text and mentions will come with a rich editor later.
export function MessageComposer({
  placeholder,
  onSend,
}: {
  placeholder: string
  onSend: (content: string) => Promise<unknown>
}) {
  const [text, setText] = useState("")
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardVisible()
  const canSend = text.trim().length > 0

  async function send() {
    if (!canSend) return
    const content = text.trim()
    setText("")
    try {
      await onSend(content)
    } catch (error) {
      setText(content)
      throw error
    }
  }

  return (
    <View
      className="flex-row items-end gap-2 border-t border-border bg-background px-3 pt-2"
      // Clear the home indicator, except when the keyboard covers it
      style={{ paddingBottom: isKeyboardVisible ? 8 : Math.max(insets.bottom, 8) }}
    >
      <TextInput
        className="max-h-32 min-h-10 flex-1 rounded-2xl border border-input px-3.5 py-2 text-base text-foreground"
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderClassName="text-muted-foreground"
        multiline
        // Enter sends on web, Shift+Enter adds a new line
        onKeyPress={(event) => {
          const nativeEvent = event.nativeEvent as { key: string; shiftKey?: boolean }
          if (Platform.OS === "web" && nativeEvent.key === "Enter" && !nativeEvent.shiftKey) {
            event.preventDefault()
            void send()
          }
        }}
      />
      <Pressable
        className={cn(
          "size-10 items-center justify-center rounded-full bg-primary",
          !canSend && "opacity-40",
        )}
        disabled={!canSend}
        onPress={send}
        accessibilityLabel="Send message"
      >
        <SendHorizontalIcon size={18} className="text-primary-foreground" />
      </Pressable>
    </View>
  )
}
