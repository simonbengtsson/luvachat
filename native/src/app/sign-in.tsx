import { signIn } from "@/lib/auth"
import { useState } from "react"
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native"

export default function SignInScreen() {
  const [serverUrl, setServerUrl] = useState(
    __DEV__ ? "http://localhost:3000" : "",
  )
  const [isPending, setIsPending] = useState(false)

  async function handleSignIn() {
    setIsPending(true)
    try {
      await signIn(serverUrl.trim())
    } finally {
      setIsPending(false)
    }
  }

  return (
    <View className="flex-1 justify-center gap-3 bg-background p-6">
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
