import { Avatar } from "@/components/avatar"
import { ScreenHeader } from "@/components/screen-header"
import { useConversationTitle } from "@/data/conversations"
import { useMembersById } from "@/data/members"
import { messageSearchInfiniteQueryOptions } from "@/data/search"
import type { MessageSearchResult } from "@/data/types"
import { formatShortDate } from "@/lib/format"
import { automaticContentInset, useIsWideLayout } from "@/lib/layout"
import { openConversationOrThread } from "@/lib/navigation"
import { useInfiniteQuery } from "@tanstack/react-query"
import { Stack } from "expo-router"
import { useEffect, useState } from "react"
import { FlatList, Platform, Pressable, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Markers the server puts around matched terms in contentPreview
const MATCH_START = "__match_start__"
const MATCH_END = "__match_end__"

export default function SearchScreen() {
  const insets = useSafeAreaInsets()
  const isWide = useIsWideLayout()
  const [text, setText] = useState("")
  const [query, setQuery] = useState("")
  const searchQuery = useInfiniteQuery(messageSearchInfiniteQueryOptions(query))
  const getTitle = useConversationTitle()
  const membersById = useMembersById()

  // Waits for a pause in typing so every key press doesn't start a search
  useEffect(() => {
    const timeoutId = setTimeout(() => setQuery(text.trim()), 250)
    return () => clearTimeout(timeoutId)
  }, [text])

  function renderItem(result: MessageSearchResult) {
    const author = membersById.get(result.userId)
    const authorName = author?.name ?? result.userId

    return (
      <Pressable
        className="flex-row gap-3 border-b border-border px-4 py-3 active:bg-accent"
        onPress={() =>
          openConversationOrThread(result.conversationId, result.threadRootMessageId)
        }
      >
        <Avatar name={authorName} imageUrl={author?.imageUrl} />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
              {authorName}
              <Text className="font-normal text-muted-foreground">
                {"  "}
                {getTitle(result.conversationId)}
              </Text>
            </Text>
            <Text className="text-xs text-muted-foreground">
              {formatShortDate(result.createdAt)}
            </Text>
          </View>
          <Text className="text-sm text-muted-foreground" numberOfLines={3}>
            <SearchPreview preview={result.contentPreview} />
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
      <ScreenHeader title="Search" />
      {/* Mobile searches from the header so nothing sits under it */}
      {isWide ? (
        <View className="border-b border-border p-3">
          <TextInput
            className="rounded-lg border border-input px-3.5 py-2.5 text-base text-foreground"
            value={text}
            onChangeText={setText}
            placeholder="Search messages"
            placeholderClassName="text-muted-foreground"
            autoCorrect={false}
            autoFocus
          />
        </View>
      ) : (
        <Stack.SearchBar
          placeholder="Search messages"
          autoFocus
          hideWhenScrolling={false}
          onChangeText={(event) => setText(event.nativeEvent.text)}
          onCancelButtonPress={() => setText("")}
        />
      )}
      <FlatList
        data={searchQuery.data?.results ?? []}
        keyExtractor={(result) => result.messageId}
        renderItem={({ item }) => renderItem(item)}
        {...automaticContentInset}
        // iOS insets the bottom through contentInsetAdjustmentBehavior
        contentContainerStyle={{ paddingBottom: Platform.OS === "ios" ? 0 : insets.bottom }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onEndReached={() => {
          if (searchQuery.hasNextPage && !searchQuery.isFetchingNextPage) {
            void searchQuery.fetchNextPage()
          }
        }}
        ListEmptyComponent={
          query && searchQuery.isSuccess ? (
            <Text className="p-8 text-center text-muted-foreground">
              No messages found
            </Text>
          ) : undefined
        }
      />
    </View>
  )
}

function SearchPreview({ preview }: { preview: string }) {
  let isMatch = false
  return preview
    .split(new RegExp(`(${MATCH_START}|${MATCH_END})`, "g"))
    .map((part, index) => {
      if (part === MATCH_START || part === MATCH_END) {
        isMatch = part === MATCH_START
        return null
      }
      return isMatch ? (
        <Text key={index} className="font-semibold text-foreground">
          {part}
        </Text>
      ) : (
        part
      )
    })
}
