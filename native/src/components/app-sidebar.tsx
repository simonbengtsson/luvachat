import { Avatar } from "@/components/avatar"
import { useHasUnreadActivity } from "@/data/activity"
import {
  getConversationDisplayName,
  isConversationUnread,
  useConversations,
} from "@/data/conversations"
import { useMembersById, useSession } from "@/data/members"
import { useSyncConnectionStatus } from "@/data/sync"
import { useHasUnreadThreads } from "@/data/threads"
import type { EnrichedConversation } from "@/data/types"
import { iconWithClassName } from "@/lib/icons"
import { automaticContentInset, useIsWideLayout } from "@/lib/layout"
import { signOut } from "@/lib/orpc"
import { cn } from "@/lib/utils"
import { router, usePathname, type Href } from "expo-router"
import {
  BellIcon,
  HashIcon,
  LogOutIcon,
  MessageSquareTextIcon,
  SearchIcon,
  SquarePenIcon,
  type LucideIcon,
} from "lucide-react-native"
import type { ReactNode } from "react"
import { Platform, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

for (const icon of [
  BellIcon,
  HashIcon,
  LogOutIcon,
  MessageSquareTextIcon,
  SearchIcon,
  SquarePenIcon,
]) {
  iconWithClassName(icon)
}

// Navigation, channels and direct messages. The start page on mobile
// ("page", titled by the stack header) and a fixed sidebar on wide screens.
export function AppSidebar({ variant }: { variant: "page" | "sidebar" }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const { data: conversations = [] } = useConversations()
  const membersById = useMembersById()
  const { data: hasUnreadThreads } = useHasUnreadThreads()
  const { data: hasUnreadActivity } = useHasUnreadActivity()

  const channels = conversations.filter((item) => item.type === "channel")
  const directMessages = conversations.filter((item) => item.type !== "channel")

  function renderConversation(conversation: EnrichedConversation) {
    const name = session
      ? getConversationDisplayName(conversation, session.id, membersById)
      : (conversation.name ?? "")
    const otherMember =
      conversation.type === "direct"
        ? membersById.get(
            conversation.memberIds.find((id) => id !== session?.id) ?? "",
          )
        : undefined

    return (
      <SidebarItem
        key={conversation.id}
        href={{
          pathname: "/c/[conversationId]",
          params: { conversationId: conversation.id },
        }}
        isSelected={pathname.startsWith(`/c/${conversation.id}`)}
        isUnread={isConversationUnread(conversation)}
        icon={
          conversation.type === "channel" ? (
            <HashIcon size={18} className="text-muted-foreground" />
          ) : (
            <Avatar name={name} imageUrl={otherMember?.imageUrl} size={20} />
          )
        }
        label={name}
      />
    )
  }

  function renderNavItem(
    href: Href & string,
    label: string,
    Icon: LucideIcon,
    isUnread?: boolean,
  ) {
    return (
      <SidebarItem
        href={href}
        isSelected={pathname === href}
        isUnread={isUnread}
        icon={<Icon size={18} className="text-muted-foreground" />}
        label={label}
      />
    )
  }

  return (
    <View
      className={cn(
        "bg-sidebar",
        variant === "sidebar" ? "w-72 border-r border-sidebar-border" : "flex-1",
      )}
    >
      <ScrollView
        {...automaticContentInset}
        className="flex-1"
        contentContainerClassName="gap-4 p-3"
      >
        {variant === "sidebar" && (
          <View className="flex-row items-center justify-between px-2 pt-2">
            <Text className="text-xl font-bold text-sidebar-foreground">
              Luvachat
            </Text>
            <NewMessageButton />
          </View>
        )}
        <View>
          {renderNavItem("/threads", "Threads", MessageSquareTextIcon, hasUnreadThreads)}
          {renderNavItem("/activity", "Activity", BellIcon, hasUnreadActivity)}
          {renderNavItem("/search", "Search", SearchIcon)}
        </View>
        {channels.length > 0 && (
          <SidebarSection title="Channels">
            {channels.map(renderConversation)}
          </SidebarSection>
        )}
        {directMessages.length > 0 && (
          <SidebarSection title="Direct messages">
            {directMessages.map(renderConversation)}
          </SidebarSection>
        )}
      </ScrollView>
      <UserBadge />
    </View>
  )
}

export function NewMessageButton() {
  return (
    <Pressable
      onPress={() => router.push("/new")}
      accessibilityLabel="New message"
      className="rounded-lg p-1.5 active:bg-sidebar-active"
    >
      <SquarePenIcon size={20} className="text-sidebar-foreground" />
    </Pressable>
  )
}

function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <Text className="mb-1 ml-2 text-xs font-semibold text-muted-foreground">
        {title}
      </Text>
      {children}
    </View>
  )
}

function SidebarItem({
  href,
  isSelected,
  isUnread,
  icon,
  label,
}: {
  href: Href
  isSelected: boolean
  isUnread?: boolean
  icon: ReactNode
  label: string
}) {
  const isWide = useIsWideLayout()

  return (
    <Pressable
      onPress={() => router.push(href)}
      className={cn(
        "mb-0.5 flex-row items-center gap-2.5 rounded-lg px-2 active:bg-sidebar-active web:hover:bg-sidebar-accent",
        // Touch screens need a taller target than the desktop sidebar
        isWide ? "py-1.5" : "py-3",
        isSelected && "bg-sidebar-active web:hover:bg-sidebar-active",
      )}
    >
      <View className="w-5 items-center">{icon}</View>
      <Text
        numberOfLines={1}
        className={cn(
          "flex-1 text-[15px] text-sidebar-foreground",
          (isSelected || isUnread) && "font-semibold",
        )}
      >
        {label}
      </Text>
      {isUnread && <View className="size-2 rounded-full bg-primary" />}
    </Pressable>
  )
}

function UserBadge() {
  const { data: session } = useSession()
  const syncStatus = useSyncConnectionStatus()
  const insets = useSafeAreaInsets()

  if (!session) return null

  return (
    <View
      className="flex-row items-center gap-2.5 border-t border-sidebar-border px-4 pt-4"
      style={{ paddingBottom: insets.bottom + 16 }}
    >
      <Avatar name={session.name} imageUrl={session.imageUrl} size={32} />
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-semibold text-sidebar-foreground">
          {session.name}
        </Text>
        <Text numberOfLines={1} className="text-xs text-muted-foreground">
          {syncStatus === "connected"
            ? "Online"
            : syncStatus === "reconnecting"
              ? "Reconnecting…"
              : "Connecting…"}
        </Text>
      </View>
      {/* Web sign out is handled by the web auth provider */}
      {Platform.OS !== "web" && (
        <Pressable
          onPress={signOut}
          accessibilityLabel="Sign out"
          className="rounded-lg p-1.5 active:bg-sidebar-active"
        >
          <LogOutIcon size={18} className="text-muted-foreground" />
        </Pressable>
      )}
    </View>
  )
}
