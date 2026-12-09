import { iconWithClassName } from "@/lib/icons"
import { useIsWideLayout } from "@/lib/layout"
import { Stack } from "expo-router"
import { ArrowLeftIcon } from "lucide-react-native"
import type { ReactNode } from "react"
import { Pressable, Text, View } from "react-native"

iconWithClassName(ArrowLeftIcon)

// On mobile the stack header shows the title and actions. On wide screens
// there is no stack header, so the page shows its own.
export function ScreenHeader({
  title,
  onBack,
  right,
}: {
  title: string
  onBack?: () => void
  right?: ReactNode
}) {
  const isWide = useIsWideLayout()

  if (!isWide) {
    return (
      <Stack.Screen
        options={{ title, headerRight: right ? () => right : undefined }}
      />
    )
  }

  return (
    <View className="h-14 flex-row items-center gap-3 border-b border-border bg-background px-4">
      {onBack && (
        <Pressable
          onPress={onBack}
          accessibilityLabel="Back"
          className="-ml-2 rounded-lg p-2 active:bg-accent"
        >
          <ArrowLeftIcon size={20} className="text-foreground" />
        </Pressable>
      )}
      <Text
        numberOfLines={1}
        className="flex-1 text-lg font-semibold text-foreground"
      >
        {title}
      </Text>
      {right}
    </View>
  )
}
