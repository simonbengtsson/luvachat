import { Avatar } from "@/components/avatar"
import { MessageComposer } from "@/components/message-composer"
import { ScreenHeader } from "@/components/screen-header"
import { conversationsQueryKey } from "@/data/conversations"
import { useSession, useWorkspaceMembers } from "@/data/members"
import { queryClient } from "@/data/queryClient"
import { iconWithClassName } from "@/lib/icons"
import { useIsWideLayout } from "@/lib/layout"
import { orpcClient } from "@/lib/orpc"
import { useMutation } from "@tanstack/react-query"
import { router } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import { CheckIcon } from "lucide-react-native"
import { useState } from "react"
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"

iconWithClassName(CheckIcon)

// Pick members to message. Sending finds or creates the direct/group
// conversation on the server and opens it.
export default function NewMessageScreen() {
  const headerHeight = useHeaderHeight()
  const isWide = useIsWideLayout()
  const { data: session } = useSession()
  const { data: members = [] } = useWorkspaceMembers()
  const [filter, setFilter] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const otherMembers = members.filter((member) => member.id !== session?.id)
  const visibleMembers = otherMembers.filter((member) =>
    member.name.toLowerCase().includes(filter.trim().toLowerCase()),
  )
  const selectedNames = otherMembers
    .filter((member) => selectedIds.includes(member.id))
    .map((member) => member.name)

  const sendMessage = useMutation({
    mutationFn: (content: string) =>
      orpcClient.sendDirectMessage({
        memberIds: selectedIds,
        conversationName: selectedNames.join(", "),
        content,
        tiptapJson: null,
        attachments: [],
      }),
    onSuccess: async ({ conversation }) => {
      await queryClient.invalidateQueries({ queryKey: conversationsQueryKey })
      router.replace({
        pathname: "/c/[conversationId]",
        params: { conversationId: conversation.id },
      })
    },
  })

  function toggleMember(memberId: string) {
    setSelectedIds((ids) =>
      ids.includes(memberId)
        ? ids.filter((id) => id !== memberId)
        : [...ids, memberId],
    )
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={isWide ? 0 : headerHeight}
    >
      <ScreenHeader title="New message" />
      <View className="gap-2 border-b border-border p-3">
        <Text className="text-sm text-muted-foreground" numberOfLines={2}>
          To:{" "}
          <Text className="font-medium text-foreground">
            {selectedNames.join(", ")}
          </Text>
        </Text>
        <TextInput
          className="rounded-lg border border-input px-3.5 py-2.5 text-base text-foreground"
          value={filter}
          onChangeText={setFilter}
          placeholder="Search people"
          placeholderClassName="text-muted-foreground"
          autoCorrect={false}
        />
      </View>
      <FlatList
        data={visibleMembers}
        keyExtractor={(member) => member.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            className="flex-row items-center gap-3 px-4 py-2.5 active:bg-accent"
            onPress={() => toggleMember(item.id)}
          >
            <Avatar name={item.name} imageUrl={item.imageUrl} size={32} />
            <Text className="flex-1 text-base text-foreground">{item.name}</Text>
            {selectedIds.includes(item.id) && (
              <CheckIcon size={18} className="text-primary" />
            )}
          </Pressable>
        )}
      />
      {selectedIds.length > 0 && (
        <MessageComposer
          placeholder={`Message ${selectedNames.join(", ")}`}
          onSend={sendMessage.mutateAsync}
        />
      )}
    </KeyboardAvoidingView>
  )
}
