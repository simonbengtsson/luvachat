import { automaticContentInset } from "@/lib/layout"
import { Avatar } from "@/components/avatar"
import { activityInfiniteQueryOptions } from "@/data/activity"
import { useConversationTitle } from "@/data/conversations"
import { useMembersById } from "@/data/members"
import type { ActivityFeedItem } from "@/data/types"
import { formatShortDate } from "@/lib/format"
import { openConversationOrThread } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useInfiniteQuery } from "@tanstack/react-query"
import { ScreenHeader } from "@/components/screen-header"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native"

// Mentions of and reactions to the current user. Items become read when the
// conversation or thread they're in is viewed.
export default function ActivityScreen() {
  const insets = useSafeAreaInsets()
  const activityQuery = useInfiniteQuery(activityInfiniteQueryOptions())
  const getTitle = useConversationTitle()
  const membersById = useMembersById()

  function renderItem(activity: ActivityFeedItem) {
    const actor = membersById.get(activity.latestActorUserId)
    const actorName = actor?.name ?? activity.latestActorUserId

    return (
      <Pressable
        className="flex-row gap-3 border-b border-border px-4 py-3 active:bg-accent"
        onPress={() =>
          openConversationOrThread(
            activity.conversationId,
            activity.threadRootMessageId,
          )
        }
      >
        <Avatar name={actorName} imageUrl={actor?.imageUrl} />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text
              className={cn(
                "flex-1 text-sm text-foreground",
                activity.isUnread && "font-semibold",
              )}
              numberOfLines={1}
            >
              {getActivitySummary(activity, actorName)}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {formatShortDate(activity.latestCreatedAt)}
            </Text>
            {activity.isUnread && (
              <View className="size-2 rounded-full bg-primary" />
            )}
          </View>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {getTitle(activity.conversationId)}
          </Text>
          <Text className="text-sm text-muted-foreground" numberOfLines={2}>
            {activity.previewText ||
              `${activity.previewAttachmentCount} attachment${activity.previewAttachmentCount === 1 ? "" : "s"}`}
          </Text>
        </View>
      </Pressable>
    )
  }

  return (
    // No background or other styles here: iOS only collapses the large title
    // when the list is the screen's first view (styled views aren't flattened).
    // The stack's contentStyle gives the background.
    <View className="flex-1">
      <ScreenHeader title="Activity" />
      <FlatList
        {...automaticContentInset}
        // iOS insets the bottom through contentInsetAdjustmentBehavior
        contentContainerStyle={{
          paddingBottom: Platform.OS === "ios" ? 0 : insets.bottom,
        }}
      data={activityQuery.data?.activity ?? []}
      keyExtractor={(activity) => activity.id}
      renderItem={({ item }) => renderItem(item)}
      onEndReached={() => {
        if (activityQuery.hasNextPage && !activityQuery.isFetchingNextPage) {
          void activityQuery.fetchNextPage()
        }
      }}
      ListEmptyComponent={
        activityQuery.isSuccess ? (
          <Text className="p-8 text-center text-muted-foreground">
            No activity yet
          </Text>
        ) : (
          <ActivityIndicator className="p-8" />
        )
      }
    />
    </View>
  )
}

function getActivitySummary(activity: ActivityFeedItem, actorName: string) {
  const others = activity.actorUserIds.length - 1
  const actors = others > 0 ? `${actorName} and ${others} other${others === 1 ? "" : "s"}` : actorName
  return activity.type === "mention"
    ? `${actors} mentioned you`
    : `${actors} reacted to your message`
}
