import { Avatar } from "@/components/avatar"
import { ComposerDock } from "@/components/composer-dock"
import { MessageComposer } from "@/components/message-composer"
import type { AttachmentInput } from "@/lib/attachments"
import { ScreenHeader } from "@/components/screen-header"
import { conversationsQueryKey } from "@/data/conversations"
import { useSession, useWorkspaceMembers } from "@/data/members"
import { queryClient } from "@/data/queryClient"
import { iconWithClassName } from "@/lib/icons"
import { automaticContentInset, useIsWideLayout } from "@/lib/layout"
import { orpcClient } from "@/lib/orpc"
import { useMutation } from "@tanstack/react-query"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { CheckIcon } from "lucide-react-native"
import { useState } from "react"
import {
  FlatList,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

iconWithClassName(CheckIcon)

// Pick members to message. Sending finds or creates the direct/group
// conversation on the server and opens it. `members` (comma separated ids)
// preselects people, e.g. from the sidebar's member list.
export default function NewMessageScreen() {
  const { members } = useLocalSearchParams<{ members?: string }>()
  // Wide screens keep the route mounted, so remount to pick up new params
  return <NewMessage key={members} initialMemberIds={members?.split(",") ?? []} />
}

function NewMessage({ initialMemberIds }: { initialMemberIds: string[] }) {
  const isWide = useIsWideLayout()
  const insets = useSafeAreaInsets()
  const { data: session } = useSession()
  const { data: members = [] } = useWorkspaceMembers()
  const [filter, setFilter] = useState("")
  const [selectedIds, setSelectedIds] = useState(initialMemberIds)

  const otherMembers = members.filter((member) => member.id !== session?.id)
  const visibleMembers = otherMembers.filter((member) =>
    member.name.toLowerCase().includes(filter.trim().toLowerCase()),
  )
  const selectedNames = otherMembers
    .filter((member) => selectedIds.includes(member.id))
    .map((member) => member.name)

  const sendMessage = useMutation({
    mutationFn: ({
      enrichedHtml,
      attachments,
    }: {
      enrichedHtml: string
      attachments: AttachmentInput[]
    }) =>
      orpcClient.sendDirectMessage({
        memberIds: selectedIds,
        conversationName: selectedNames.join(", "),
        enrichedHtml,
        attachments,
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
    <View className="flex-1">
      <ScreenHeader title="New message" />
      {/* Mobile filters from the header so nothing sits under it */}
      {isWide ? (
        <View className="border-b border-border p-3">
          <TextInput
            className="rounded-lg border border-input px-3.5 py-2.5 text-base text-foreground"
            value={filter}
            onChangeText={setFilter}
            placeholder="Search people"
            placeholderClassName="text-muted-foreground"
            autoCorrect={false}
          />
        </View>
      ) : (
        <Stack.SearchBar
          placeholder="Search people"
          hideWhenScrolling={false}
          onChangeText={(event) => setFilter(event.nativeEvent.text)}
          onCancelButtonPress={() => setFilter("")}
        />
      )}
      <FlatList
        {...automaticContentInset}
        // The composer clears the home indicator once people are selected, and
        // iOS insets it through contentInsetAdjustmentBehavior otherwise
        contentContainerStyle={{
          paddingBottom:
            selectedIds.length > 0 || Platform.OS === "ios" ? 0 : insets.bottom,
        }}
        ListHeaderComponent={
          <Text
            className="px-4 py-3 text-sm text-muted-foreground"
            numberOfLines={2}
          >
            To:{" "}
            <Text className="font-medium text-foreground">
              {selectedNames.join(", ")}
            </Text>
          </Text>
        }
        data={visibleMembers}
        keyExtractor={(member) => member.id}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        renderItem={({ item }) => (
          <Pressable
            className="flex-row items-center gap-3 px-4 py-2.5 active:bg-accent"
            onPress={() => toggleMember(item.id)}
          >
            <Avatar name={item.name} imageUrl={item.imageUrl} size={32} />
            <Text className="flex-1 text-base text-foreground">
              {item.name}
            </Text>
            {selectedIds.includes(item.id) && (
              <CheckIcon size={18} className="text-primary" />
            )}
          </Pressable>
        )}
      />
      {selectedIds.length > 0 && (
        <ComposerDock>
          <MessageComposer
            placeholder={`Message ${selectedNames.join(", ")}`}
            onSend={(enrichedHtml, attachments) =>
              sendMessage.mutateAsync({ enrichedHtml, attachments })
            }
          />
        </ComposerDock>
      )}
    </View>
  )
}
