import type { LucideIcon } from "lucide-react-native"
import { Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Full screen message with an optional action, for errors and missing pages
export function StatusPage({
  icon: Icon,
  title,
  message,
  details,
  action,
}: {
  icon: LucideIcon
  title: string
  message: string
  // Extra technical info, e.g. the error message in development
  details?: string
  action?: { label: string; onPress: () => void }
}) {
  const insets = useSafeAreaInsets()

  return (
    <View
      className="flex-1 items-center justify-center gap-3 bg-background p-8"
      style={{ paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }}
    >
      <View className="mb-1 rounded-xl bg-muted p-2.5">
        <Icon size={20} className="text-foreground" />
      </View>
      <Text className="text-center text-xl font-semibold text-foreground">
        {title}
      </Text>
      <Text className="max-w-md text-center text-base text-muted-foreground">
        {message}
      </Text>
      {details && (
        <Text
          selectable
          className="max-w-md text-center font-mono text-xs text-muted-foreground"
        >
          {details}
        </Text>
      )}
      {action && (
        <Pressable
          className="mt-2 rounded-lg border border-border px-4 py-2.5 active:bg-accent"
          onPress={action.onPress}
        >
          <Text className="font-medium text-foreground">{action.label}</Text>
        </Pressable>
      )}
    </View>
  )
}
