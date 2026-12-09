import { initializeSyncConnection } from "@/data/sync"
import { Stack } from "expo-router"
import { useEffect } from "react"

// Screens for a signed-in user. Keeps the realtime sync connection open.
export default function AppLayout() {
  useEffect(() => initializeSyncConnection(), [])

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: "Luvachat" }} />
      <Stack.Screen name="c/[conversationId]" options={{ title: "" }} />
    </Stack>
  )
}
