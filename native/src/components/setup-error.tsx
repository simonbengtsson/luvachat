import type { AppErrorView } from "@/data/types"
import { Linking, Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Shown when the server is misconfigured, e.g. missing Cloudflare Access settings
export function SetupError({ error }: { error: AppErrorView }) {
  const insets = useSafeAreaInsets()

  return (
    <View
      className="flex-1 items-center justify-center gap-3 bg-background p-8"
      style={{ paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }}
    >
      <Text className="text-center text-xl font-semibold text-foreground">
        {error.title}
      </Text>
      <Text className="max-w-md text-center text-base text-muted-foreground">
        {error.message}
      </Text>
      {error.action && (
        <Pressable
          className="mt-2 rounded-lg bg-primary px-4 py-2.5"
          onPress={() => Linking.openURL(error.action!.href)}
        >
          <Text className="font-medium text-primary-foreground">
            {error.action.label}
          </Text>
        </Pressable>
      )}
    </View>
  )
}
