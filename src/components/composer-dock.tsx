import type { ReactNode } from "react"
import { View } from "react-native"
import { KeyboardStickyView } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Keeps a composer at the bottom of the screen and above the keyboard. Used
// below lists that aren't chats (MessageList docks its own composer).
export function ComposerDock({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()

  return (
    // The safe area below the composer is covered by the keyboard
    <KeyboardStickyView offset={{ opened: insets.bottom }}>
      <View
        className="bg-background"
        style={{ paddingBottom: insets.bottom + 8 }}
      >
        {children}
      </View>
    </KeyboardStickyView>
  )
}
