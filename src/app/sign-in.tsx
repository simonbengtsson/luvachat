import { signIn, signInWithCloudflare } from "@/lib/auth"
import Constants from "expo-constants"
import { useState } from "react"
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// In dev, the worker runs on the same machine as Metro (port 3000), so use
// Metro's host. localhost would point at the phone itself on a real device.
const devServerUrl = __DEV__
  ? `http://${Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost"}:3000`
  : ""

export default function SignInScreen() {
  const [serverUrl, setServerUrl] = useState(devServerUrl)
  // For self-hosted workspaces on other addresses (and App Review's demo
  // workspace), so it's tucked away
  const [showAddress, setShowAddress] = useState(__DEV__)
  const [pending, setPending] = useState<"cloudflare" | "address">()
  const insets = useSafeAreaInsets()

  async function run(
    kind: "cloudflare" | "address",
    action: () => Promise<boolean>,
  ) {
    setPending(kind)
    try {
      await action()
    } finally {
      setPending(undefined)
    }
  }

  return (
    <View
      className="flex-1 items-center justify-center bg-background p-6"
      style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
    >
      {/* Phone width on wide screens */}
      <View className="w-full max-w-sm gap-3">
        <Text className="text-3xl font-bold text-foreground">Luvachat</Text>
        <Text className="mb-6 text-base text-muted-foreground">
          Team chat that runs on your own Cloudflare account.
        </Text>

        <Pressable
          className="items-center rounded-lg bg-primary py-3.5 disabled:opacity-50"
          onPress={() => run("cloudflare", signInWithCloudflare)}
          disabled={pending !== undefined}
        >
          {pending === "cloudflare" ? (
            <ActivityIndicator />
          ) : (
            <Text className="text-base font-semibold text-primary-foreground">
              Set up with Cloudflare
            </Text>
          )}
        </Pressable>
        <Text className="text-center text-sm text-muted-foreground">
          Pick a workspace on your Cloudflare account or create a new one
        </Text>

        {showAddress ? (
          <>
            <Text className="mt-8 text-sm font-medium text-foreground">
              Workspace address
            </Text>
            <TextInput
              className="rounded-lg border border-input px-3.5 py-3 text-base text-foreground"
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder="chat.example.com"
              placeholderClassName="text-muted-foreground"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              autoFocus={!__DEV__}
              onSubmitEditing={() =>
                run("address", () => signIn(toUrl(serverUrl)))
              }
            />
            <Pressable
              className="items-center rounded-lg border border-input py-3.5 disabled:opacity-50"
              onPress={() => run("address", () => signIn(toUrl(serverUrl)))}
              disabled={pending !== undefined || !serverUrl.trim()}
            >
              {pending === "address" ? (
                <ActivityIndicator />
              ) : (
                <Text className="text-base font-semibold text-foreground">
                  Sign in
                </Text>
              )}
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={() => setShowAddress(true)}
            className="mt-8 items-center py-2 active:opacity-70"
          >
            <Text className="text-sm text-muted-foreground">
              Have a workspace address?
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

// Allows typing just the host, like demo.luvachat.app
function toUrl(address: string) {
  const trimmed = address.trim()
  return /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`
}
