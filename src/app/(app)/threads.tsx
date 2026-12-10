import { automaticContentInset } from "@/lib/layout"
import { Avatar } from "@/components/avatar"
import { useConversationTitle } from "@/data/conversations"
import { useMembersById } from "@/data/members"
import { threadsInfiniteQueryOptions } from "@/data/threads"
import type { ThreadOverviewItem } from "@/data/types"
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

export default function ThreadsScreen() {
  const insets = useSafeAreaInsets()
  const threadsQuery = useInfiniteQuery(threadsInfiniteQueryOptions())
  const getTitle = useConversationTitle()
  const membersById = useMembersById()

  function renderItem(item: ThreadOverviewItem) {
    const { message } = item
    const author = membersById.get(message.userId)
    const isThread = item.type === "thread"

    return (
      <Pressable
        className="flex-row gap-3 border-b border-border px-4 py-3 active:bg-accent"
        onPress={() =>
          openConversationOrThread(
            message.conversationId,
            isThread ? message.id : null,
          )
        }
      >
        <Avatar name={author?.name ?? message.userId} imageUrl={author?.imageUrl} />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text
              className={cn(
                "flex-1 text-sm text-muted-foreground",
                item.isUnread && "font-semibold text-foreground",
              )}
              numberOfLines={1}
            >
              {getTitle(message.conversationId)}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {formatShortDate(item.activityAt)}
            </Text>
            {item.isUnread && <View className="size-2 rounded-full bg-primary" />}
          </View>
          <Text className="text-base text-foreground" numberOfLines={2}>
            <Text className="font-semibold">{author?.name ?? message.userId}: </Text>
            {message.content || "Attachment"}
          </Text>
          <Text className="text-sm font-medium text-primary">
            {isThread
              ? `${message.threadReplyCount} ${message.threadReplyCount === 1 ? "reply" : "replies"}`
              : "Open conversation"}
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
      <ScreenHeader title="Threads" />
      <FlatList
        {...automaticContentInset}
        // iOS insets the bottom through contentInsetAdjustmentBehavior
        contentContainerStyle={{
          paddingBottom: Platform.OS === "ios" ? 0 : insets.bottom,
        }}
      data={threadsQuery.data?.items ?? []}
      keyExtractor={(item) => `${item.type}-${item.message.id}`}
      renderItem={({ item }) => renderItem(item)}
      onEndReached={() => {
        if (threadsQuery.hasNextPage && !threadsQuery.isFetchingNextPage) {
          void threadsQuery.fetchNextPage()
        }
      }}
      ListEmptyComponent={
        threadsQuery.isSuccess ? (
          <Text className="p-8 text-center text-muted-foreground">
            No threads yet
          </Text>
        ) : (
          <ActivityIndicator className="p-8" />
        )
      }
    />
    </View>
  )
}
