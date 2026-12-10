import { AppSidebar } from "@/components/app-sidebar"
import { DemoBanner } from "@/components/demo-banner"
import { ProfileNameSetup } from "@/components/profile-name-setup"
import { SetupError } from "@/components/setup-error"
import { LoadingPage } from "@/components/status-page"
import { initializeSyncConnection } from "@/data/sync"
import { useIsWideLayout } from "@/lib/layout"
import { orpcClient } from "@/lib/orpc"
import { usePushNotifications } from "@/lib/push-notifications"
import { useQuery } from "@tanstack/react-query"
import { Slot, Stack } from "expo-router"
import { useEffect } from "react"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Keeps the sidebar (start page) underneath any page on mobile, so back
// always leads to it
export const unstable_settings = { anchor: "index" }

// Screens for a signed-in user
export default function AppLayout() {
  const { data, isPending } = useQuery({
    queryKey: ["sidebar-session"],
    queryFn: () => orpcClient.getSidebarSession(),
  })

  // Also avoids flashing the app before the setup error or name screen
  if (isPending) {
    return <LoadingPage />
  }
  if (data?.setupError) {
    return <SetupError error={data.setupError} />
  }
  if (data?.needsName) {
    return <ProfileNameSetup />
  }

  return (
    <View className="flex-1">
      {data?.deploymentMode === "demo" && data.session && (
        <DemoBanner currentUserId={data.session.id} />
      )}
      <SignedInLayout />
    </View>
  )
}

// Sidebar next to the page on wide screens, a stack starting at the sidebar
// on mobile. Keeps the realtime sync connection open while mounted.
function SignedInLayout() {
  const isWide = useIsWideLayout()
  const insets = useSafeAreaInsets()

  useEffect(() => initializeSyncConnection(), [])
  usePushNotifications()

  if (isWide) {
    return (
      <View
        className="flex-1 flex-row bg-background"
        style={{
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <AppSidebar variant="sidebar" />
        <View className="flex-1">
          <Slot />
        </View>
      </View>
    )
  }

  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: "minimal",
        headerLargeTitle: true,
      }}
    >
      <Stack.Screen name="index" options={{ title: "Luvachat" }} />
      <Stack.Screen name="threads" options={{ title: "Threads" }} />
      <Stack.Screen name="activity" options={{ title: "Activity" }} />
      <Stack.Screen name="search" options={{ title: "Search" }} />
      <Stack.Screen name="profile" options={{ title: "Profile" }} />
      {/* Screens with a composer use small titles, like Messages and Mail
          (chats start scrolled to the end, so a large title would look
          collapsed anyway) */}
      <Stack.Screen
        name="c/[conversationId]/index"
        options={{ title: "", headerLargeTitle: false }}
      />
      <Stack.Screen
        name="c/[conversationId]/thread/[messageId]"
        options={{ title: "Thread", headerLargeTitle: false }}
      />
      <Stack.Screen
        name="new"
        options={{
          title: "New message",
          presentation: "modal",
          headerLargeTitle: false,
        }}
      />
      <Stack.Screen
        name="new-channel"
        options={{
          title: "New channel",
          presentation: "modal",
          headerLargeTitle: false,
        }}
      />
    </Stack>
  )
}
