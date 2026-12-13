import { Avatar } from "@/components/avatar"
import { useHasUnreadActivity } from "@/data/activity"
import {
  getConversationDisplayName,
  isConversationUnread,
  useConversations,
} from "@/data/conversations"
import {
  useMembersById,
  useSession,
  useWorkspaceMembers,
} from "@/data/members"
import { useSyncConnectionStatus } from "@/data/sync"
import { useHasUnreadThreads } from "@/data/threads"
import type { EnrichedConversation } from "@/data/types"
import { iconWithClassName } from "@/lib/icons"
import { automaticContentInset, useIsWideLayout } from "@/lib/layout"
import { getCredentials } from "@/lib/auth"
import { orpcClient, signOut } from "@/lib/orpc"
import { useQuery } from "@tanstack/react-query"
import {
  unregisterPushNotifications,
  useNotificationPermission,
} from "@/lib/push-notifications"
import { cn } from "@/lib/utils"
import { router, usePathname, type Href } from "expo-router"
import {
  BellIcon,
  HashIcon,
  LogOutIcon,
  MessageSquareTextIcon,
  PlusIcon,
  SearchIcon,
  SquarePenIcon,
  type LucideIcon,
} from "lucide-react-native"
import type { ReactNode } from "react"
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

for (const icon of [
  BellIcon,
  HashIcon,
  LogOutIcon,
  MessageSquareTextIcon,
  PlusIcon,
  SearchIcon,
  SquarePenIcon,
]) {
  iconWithClassName(icon)
}

function useSidebarSession() {
  // Loaded by the app layout
  return useQuery({
    queryKey: ["sidebar-session"],
    queryFn: () => orpcClient.getSidebarSession(),
  })
}

// Navigation, channels, groups and members. The start page on mobile
// ("page", titled by the stack header) and a fixed sidebar on wide screens.
export function AppSidebar({ variant }: { variant: "page" | "sidebar" }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const { data: conversations = [] } = useConversations()
  const { data: members = [] } = useWorkspaceMembers()
  const membersById = useMembersById()
  const { data: sidebar } = useSidebarSession()
  const { data: hasUnreadThreads } = useHasUnreadThreads()
  const { data: hasUnreadActivity } = useHasUnreadActivity()

  const channels = conversations.filter((item) => item.type === "channel")
  const groups = conversations.filter((item) => item.type === "group")
  // Members open their direct conversation, or a new message to them
  const directConversationsByMemberId = new Map(
    conversations
      .filter((item) => item.type === "direct")
      .map((item) => [
        item.memberIds.find((id) => id !== session?.id) ?? session?.id,
        item,
      ]),
  )
  const otherMembers = members.filter((member) => member.id !== session?.id)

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
    // As the start page on mobile, the wrapper has no styles so it's
    // flattened and the ScrollView is the screen's first view, which iOS
    // needs to collapse the large title
    <View
      className={
        variant === "sidebar" ? "w-72 border-r border-sidebar-border bg-sidebar" : "flex-1"
      }
    >
      <ScrollView
        {...automaticContentInset}
        className="flex-1 bg-sidebar"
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
        <SidebarSection title="Channels">
          {channels.map(renderConversation)}
          <SidebarItem
            href="/new-channel"
            isSelected={pathname === "/new-channel"}
            icon={<PlusIcon size={18} className="text-muted-foreground" />}
            label="Add Channel"
          />
        </SidebarSection>
        {groups.length > 0 && (
          <SidebarSection title="Groups">
            {groups.map(renderConversation)}
          </SidebarSection>
        )}
        <SidebarSection title="Members">
          {otherMembers.map((member) => {
            const conversation = directConversationsByMemberId.get(member.id)
            return (
              <SidebarItem
                key={member.id}
                href={
                  conversation
                    ? {
                        pathname: "/c/[conversationId]",
                        params: { conversationId: conversation.id },
                      }
                    : { pathname: "/new", params: { members: member.id } }
                }
                isSelected={
                  conversation
                    ? pathname.startsWith(`/c/${conversation.id}`)
                    : false
                }
                isUnread={conversation && isConversationUnread(conversation)}
                icon={
                  <Avatar
                    name={member.name}
                    imageUrl={member.imageUrl}
                    size={20}
                  />
                }
                label={member.name}
              />
            )
          })}
          {sidebar?.addMemberUrl && (
            <SidebarItem
              onPress={() => Linking.openURL(sidebar.addMemberUrl!)}
              isSelected={false}
              icon={<PlusIcon size={18} className="text-muted-foreground" />}
              label="Add Member"
            />
          )}
        </SidebarSection>
        <EnableNotificationsCard />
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
  onPress,
  isSelected,
  isUnread,
  icon,
  label,
}: {
  href?: Href
  onPress?: () => void
  isSelected: boolean
  isUnread?: boolean
  icon: ReactNode
  label: string
}) {
  const isWide = useIsWideLayout()

  return (
    <Pressable
      onPress={onPress ?? (() => router.push(href!))}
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

// Shown until notifications are allowed or denied (iOS only for now)
function EnableNotificationsCard() {
  const { canAsk, enable } = useNotificationPermission()
  if (!canAsk) return null

  return (
    <Pressable
      onPress={enable}
      className="flex-row items-start gap-3 rounded-lg border border-sidebar-border px-3 py-3 active:bg-sidebar-active"
    >
      <BellIcon size={16} className="mt-0.5 text-muted-foreground" />
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-medium text-sidebar-foreground">
          Enable notifications
        </Text>
        <Text className="mt-1 text-xs text-muted-foreground">
          Get notified about new messages and replies.
        </Text>
      </View>
    </Pressable>
  )
}

function UserBadge() {
  const { data: session } = useSession()
  const syncStatus = useSyncConnectionStatus()
  const insets = useSafeAreaInsets()
  const { data: sidebar } = useSidebarSession()

  if (!session) return null

  return (
    <View
      className="flex-row items-center gap-2.5 border-t border-sidebar-border bg-sidebar px-4 pt-4"
      style={{ paddingBottom: insets.bottom + 16 }}
    >
      <Pressable
        onPress={() => router.push("/profile")}
        accessibilityLabel="Profile"
        className="min-w-0 flex-1 flex-row items-center gap-2.5 active:opacity-70"
      >
        <Avatar name={session.name} imageUrl={session.imageUrl} size={32} />
        <View className="min-w-0 flex-1">
          <Text
            numberOfLines={1}
            className="font-semibold text-sidebar-foreground"
          >
            {session.name}
          </Text>
          <Text numberOfLines={1} className="text-xs text-muted-foreground">
            {syncStatus === "connected"
              ? (sidebar?.workspaceName ??
                new URL(getCredentials()!.serverUrl).host)
              : syncStatus === "reconnecting"
                ? "Reconnecting…"
                : "Connecting…"}
          </Text>
        </View>
      </Pressable>
      {/* Web signs out of the web auth provider (Cloudflare Access) */}
      {(Platform.OS !== "web" || sidebar?.logoutUrl) && (
        <Pressable
          onPress={async () => {
            if (Platform.OS === "web") {
              window.location.href = sidebar!.logoutUrl!
              return
            }
            await unregisterPushNotifications().catch(() => {})
            await signOut()
          }}
          accessibilityLabel="Sign out"
          className="rounded-lg p-1.5 active:bg-sidebar-active"
        >
          <LogOutIcon size={18} className="text-muted-foreground" />
        </Pressable>
      )}
    </View>
  )
}
