import { signIn } from "@/lib/auth"
import Constants from "expo-constants"
import { useState } from "react"
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// In dev, the worker runs on the same machine as Metro (port 3000), so use
// Metro's host. localhost would point at the phone itself on a real device.
const devServerUrl = __DEV__
  ? `http://${Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost"}:3000`
  : ""

export default function SignInScreen() {
  const [serverUrl, setServerUrl] = useState(devServerUrl)
  const [isPending, setIsPending] = useState(false)
  const insets = useSafeAreaInsets()

  async function handleSignIn() {
    setIsPending(true)
    try {
      await signIn(serverUrl.trim())
    } finally {
      setIsPending(false)
    }
  }

  return (
    <View
      className="flex-1 justify-center gap-3 bg-background p-6"
      style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
    >
      <Text className="mb-6 text-3xl font-bold text-foreground">Luvachat</Text>
      <Text className="text-sm font-medium text-foreground">Workspace URL</Text>
      <TextInput
        className="rounded-lg border border-input px-3.5 py-3 text-base text-foreground"
        value={serverUrl}
        onChangeText={setServerUrl}
        placeholder="https://chat.example.com"
        placeholderClassName="text-muted-foreground"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        onSubmitEditing={handleSignIn}
      />
      <Pressable
        className="items-center rounded-lg bg-primary py-3.5 disabled:opacity-50"
        onPress={handleSignIn}
        disabled={isPending || !serverUrl.trim()}
      >
        {isPending ? (
          <ActivityIndicator />
        ) : (
          <Text className="text-base font-semibold text-primary-foreground">
            Sign in
          </Text>
        )}
      </Pressable>
    </View>
  )
}
