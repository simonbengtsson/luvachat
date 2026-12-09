import { AppSidebar, NewMessageButton } from "@/components/app-sidebar"
import { useConversations } from "@/data/conversations"
import { useIsWideLayout } from "@/lib/layout"
import { Redirect, Stack } from "expo-router"
import { Text, View } from "react-native"

// The sidebar is the start page on mobile. On wide screens it's always
// visible, so open the first conversation instead.
export default function StartScreen() {
  const isWide = useIsWideLayout()
  const { data: conversations } = useConversations()

  if (!isWide) {
    return (
      <>
        <Stack.Screen options={{ headerRight: () => <NewMessageButton /> }} />
        <AppSidebar variant="page" />
      </>
    )
  }

  const firstConversation = conversations?.at(0)
  if (firstConversation) {
    return (
      <Redirect
        href={{
          pathname: "/c/[conversationId]",
          params: { conversationId: firstConversation.id },
        }}
      />
    )
  }

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <Text className="text-muted-foreground">
        {conversations ? "No conversations yet" : ""}
      </Text>
    </View>
  )
}
