import type { ReactNode } from "react"
import { View } from "react-native"

// No on-screen keyboard to follow on web
export function ComposerDock({ children }: { children: ReactNode }) {
  return <View className="pb-2">{children}</View>
}
