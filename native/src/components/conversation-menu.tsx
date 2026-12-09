import { DropdownMenu } from "@/components/dropdown-menu"
import {
  useDeleteConversation,
  useSetNotificationLevel,
} from "@/data/conversation-actions"
import type { EnrichedConversation } from "@/data/types"
import { confirmDestructive } from "@/lib/confirm"
import { iconWithClassName } from "@/lib/icons"
import { useIsWideLayout } from "@/lib/layout"
import { Stack } from "expo-router"
import { EllipsisIcon } from "lucide-react-native"
import { Platform } from "react-native"

iconWithClassName(EllipsisIcon)

// Whether the conversation menu goes in the native header (iOS on mobile)
// rather than the ScreenHeader's `right`
export function useNativeConversationMenu() {
  const isWide = useIsWideLayout()
  return !isWide && Platform.OS === "ios"
}

// Mute and delete a conversation: a native header menu on iOS mobile, a
// dropdown elsewhere (Android needs image icons for native menus)
export function ConversationMenu({
  conversation,
}: {
  conversation: EnrichedConversation
}) {
  const isNative = useNativeConversationMenu()
  const setNotificationLevel = useSetNotificationLevel(conversation.id)
  const deleteConversation = useDeleteConversation(conversation.id)

  const isMuted = conversation.notificationLevel === "muted"
  const muteLabel = isMuted ? "Unmute notifications" : "Mute notifications"
  const deleteLabel =
    conversation.type === "channel" ? "Delete channel" : "Delete conversation"

  const toggleMute = () => setNotificationLevel.mutate(isMuted ? "all" : "muted")
  const confirmDelete = async () => {
    const title =
      conversation.type === "channel"
        ? `Delete #${conversation.name}?`
        : "Delete this conversation?"
    if (await confirmDestructive(title, "Delete")) deleteConversation.mutate()
  }

  if (isNative) {
    return (
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="Conversation options">
          <Stack.Toolbar.MenuAction
            icon={isMuted ? "bell" : "bell.slash"}
            onPress={toggleMute}
          >
            {muteLabel}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={confirmDelete}>
            {deleteLabel}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
    )
  }

  return (
    <DropdownMenu
      icon={EllipsisIcon}
      accessibilityLabel="Conversation options"
      items={[
        { label: muteLabel, onPress: toggleMute },
        { label: deleteLabel, onPress: confirmDelete, destructive: true },
      ]}
    />
  )
}
