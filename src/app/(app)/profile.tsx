import { ScreenHeader } from "@/components/screen-header"
import {
  sessionQueryKey,
  useSession,
  workspaceMembersQueryKey,
} from "@/data/members"
import { automaticContentInset } from "@/lib/layout"
import { orpcClient } from "@/lib/orpc"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router } from "expo-router"
import * as WebBrowser from "expo-web-browser"
import { useState } from "react"
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"

// Your name in the workspace, and a link to manage (e.g. update) the
// workspace itself. Only Cloudflare Access workspaces store names
// themselves; on Luvabase and in demo mode they come from elsewhere.
export default function ProfileScreen() {
  const { data: session } = useSession()
  const { data: sidebar } = useQuery({
    queryKey: ["sidebar-session"],
    queryFn: () => orpcClient.getSidebarSession(),
  })
  const [name, setName] = useState<string>()
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: () => orpcClient.setProfileName({ name: name! }),
    onSuccess: async () => {
      await Promise.all(
        [sessionQueryKey, workspaceMembersQueryKey, ["sidebar-session"]].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      )
      router.back()
    },
  })

  const isEditable = sidebar?.deploymentMode === "cloudflare"
  const value = name ?? session?.name ?? ""
  const canSave =
    isEditable && !save.isPending && name !== undefined && name.trim() !== ""

  return (
    <View className="flex-1">
      <ScreenHeader
        title="Profile"
        onBack={() => router.back()}
        right={
          isEditable &&
          (save.isPending ? (
            <ActivityIndicator />
          ) : (
            <Pressable
              onPress={() => save.mutate()}
              disabled={!canSave}
              className="px-2 py-1"
            >
              <Text
                className={
                  canSave
                    ? "text-base font-semibold text-primary"
                    : "text-base font-semibold text-muted-foreground"
                }
              >
                Save
              </Text>
            </Pressable>
          ))
        }
      />
      <ScrollView
        {...automaticContentInset}
        className="flex-1"
        contentContainerClassName="gap-2 p-4"
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-sm font-medium text-foreground">Name</Text>
        <TextInput
          className="rounded-lg border border-input px-3.5 py-2.5 text-base text-foreground disabled:opacity-50"
          value={value}
          onChangeText={setName}
          onSubmitEditing={() => canSave && save.mutate()}
          editable={isEditable}
          placeholder="Your name"
          placeholderClassName="text-muted-foreground"
          autoComplete="name"
          returnKeyType="done"
        />
        <Text className="text-sm text-muted-foreground">
          {isEditable
            ? "Shown to others in the workspace."
            : sidebar?.deploymentMode === "luvabase"
              ? "Your name comes from your Luvabase account."
              : "Names can't be changed in demo mode."}
        </Text>
        {save.error && (
          <Text className="text-sm text-destructive">
            Couldn't save your name. Please try again.
          </Text>
        )}

        {sidebar?.manageUrl && (
          <>
            <Text className="mt-6 text-sm font-medium text-foreground">
              Workspace
            </Text>
            <Pressable
              // An auth session like signing in, so it shares that
              // luvachat.app session (openBrowserAsync has its own cookies
              // on iOS), and a new tab on web
              onPress={() =>
                Platform.OS === "web"
                  ? Linking.openURL(sidebar.manageUrl!)
                  : WebBrowser.openAuthSessionAsync(sidebar.manageUrl!)
              }
              className="items-center rounded-lg border border-input py-3 active:bg-accent"
            >
              <Text className="text-base font-semibold text-foreground">
                Manage workspace
              </Text>
            </Pressable>
            <Text className="text-sm text-muted-foreground">
              {sidebar.deploymentMode === "luvabase"
                ? "Opens your Luvabase admin."
                : "Update to the latest version or create another workspace on luvachat.app."}
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  )
}
