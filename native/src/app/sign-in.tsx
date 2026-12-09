import { signIn } from "@/lib/auth"
import { useTheme } from "expo-router"
import { useState } from "react"
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native"

export default function SignInScreen() {
  const { colors } = useTheme()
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
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.text }]}>Luvachat</Text>
      <Text style={[styles.label, { color: colors.text }]}>
        Workspace URL
      </Text>
      <TextInput
        style={[
          styles.input,
          { color: colors.text, borderColor: colors.border },
        ]}
        value={serverUrl}
        onChangeText={setServerUrl}
        placeholder="https://chat.example.com"
        placeholderTextColor="#888"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        onSubmitEditing={handleSignIn}
      />
      <Pressable
        style={[styles.button, { backgroundColor: colors.primary }]}
        onPress={handleSignIn}
        disabled={isPending || !serverUrl.trim()}
      >
        {isPending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Sign in</Text>
        )}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 32, fontWeight: "700", marginBottom: 24 },
  label: { fontSize: 14, fontWeight: "500" },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  button: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
})
