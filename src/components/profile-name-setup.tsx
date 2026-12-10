import { sessionQueryKey, workspaceMembersQueryKey } from "@/data/members"
import { orpcClient } from "@/lib/orpc"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Shown after a Cloudflare Access user's first sign-in, since Access doesn't
// always provide a name
export function ProfileNameSetup() {
  const [name, setName] = useState("")
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: () => orpcClient.setProfileName({ name }),
    onSuccess: () =>
      Promise.all(
        [["sidebar-session"], sessionQueryKey, workspaceMembersQueryKey].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  })
  const canSubmit = !isPending && name.trim().length > 0

  return (
    <View
      className="flex-1 items-center justify-center bg-background p-6"
      style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
    >
      {/* Phone width on wide screens */}
      <View className="w-full max-w-sm gap-3">
        <Text className="text-3xl font-bold text-foreground">Welcome</Text>
        <Text className="mb-6 text-base text-muted-foreground">
          What should others in the workspace call you?
        </Text>
        <TextInput
          className="rounded-lg border border-input px-3.5 py-3 text-base text-foreground"
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderClassName="text-muted-foreground"
          autoComplete="name"
          autoFocus
          onSubmitEditing={() => canSubmit && mutate()}
        />
        <Pressable
          className="items-center rounded-lg bg-primary py-3.5 disabled:opacity-50"
          onPress={() => mutate()}
          disabled={!canSubmit}
        >
          {isPending ? (
            <ActivityIndicator />
          ) : (
            <Text className="text-base font-semibold text-primary-foreground">
              Continue
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  )
}
