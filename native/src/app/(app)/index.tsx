import {
  getConversationDisplayName,
  isConversationUnread,
  useConversations,
} from "@/data/conversations"
import { useMembersById, useSession } from "@/data/members"
import { useSyncConnectionStatus } from "@/data/sync"
import type { EnrichedConversation } from "@/data/types"
import { signOut } from "@/lib/orpc"
import { cn } from "@/lib/utils"
import { Link, Stack } from "expo-router"
import { Platform, Pressable, SectionList, Text, View } from "react-native"

export default function ConversationsScreen() {
  const { data: session } = useSession()
  const { data: conversations = [] } = useConversations()
  const membersById = useMembersById()
  const syncStatus = useSyncConnectionStatus()

  const sections = [
    {
      title: "Channels",
      data: conversations.filter((conversation) => conversation.type === "channel"),
    },
    {
      title: "Direct messages",
      data: conversations.filter((conversation) => conversation.type !== "channel"),
    },
  ].filter((section) => section.data.length > 0)

  function renderConversation(conversation: EnrichedConversation) {
    const name = session
      ? getConversationDisplayName(conversation, session.id, membersById)
      : (conversation.name ?? "")
    const isUnread = isConversationUnread(conversation)

    return (
      <Link
        href={{
          pathname: "/c/[conversationId]",
          params: { conversationId: conversation.id },
        }}
        asChild
      >
        <Pressable className="flex-row items-center px-4 py-3 active:bg-accent">
          <Text
            className={cn(
              "flex-1 text-base text-foreground",
              isUnread && "font-semibold",
            )}
            numberOfLines={1}
          >
            {conversation.type === "channel" ? `# ${name}` : name}
          </Text>
          {isUnread && <View className="size-2 rounded-full bg-primary" />}
        </Pressable>
      </Link>
    )
  }

  return (
    <>
      <Stack.Screen
        options={{
          // Web sign out is handled by the web auth provider
          headerRight:
            Platform.OS === "web"
              ? undefined
              : () => (
                  <Pressable onPress={signOut}>
                    <Text className="text-primary">Sign out</Text>
                  </Pressable>
                ),
        }}
      />
      <SectionList
        className="bg-background"
        contentInsetAdjustmentBehavior="automatic"
        sections={sections}
        keyExtractor={(conversation) => conversation.id}
        ListHeaderComponent={
          syncStatus === "connected" ? undefined : (
            <Text className="px-4 pt-3 text-sm text-muted-foreground">
              {syncStatus === "reconnecting" ? "Reconnecting…" : "Connecting…"}
            </Text>
          )
        }
        renderSectionHeader={({ section }) => (
          <Text className="bg-background px-4 pb-1 pt-5 text-xs font-medium uppercase text-muted-foreground">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => renderConversation(item)}
      />
    </>
  )
}
