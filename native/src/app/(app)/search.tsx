import { Avatar } from "@/components/avatar"
import { useConversationTitle } from "@/data/conversations"
import { useMembersById } from "@/data/members"
import { messageSearchInfiniteQueryOptions } from "@/data/search"
import type { MessageSearchResult } from "@/data/types"
import { formatShortDate } from "@/lib/format"
import { openConversationOrThread } from "@/lib/navigation"
import { useInfiniteQuery } from "@tanstack/react-query"
import { useState } from "react"
import { ScreenHeader } from "@/components/screen-header"
import { FlatList, Pressable, Text, TextInput, View } from "react-native"

// Markers the server puts around matched terms in contentPreview
const MATCH_START = "__match_start__"
const MATCH_END = "__match_end__"

export default function SearchScreen() {
  const [text, setText] = useState("")
  const [query, setQuery] = useState("")
  const searchQuery = useInfiniteQuery(messageSearchInfiniteQueryOptions(query))
  const getTitle = useConversationTitle()
  const membersById = useMembersById()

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
    <View className="flex-1 bg-background">
      <ScreenHeader title="Search" />
      <View className="border-b border-border p-3">
        <TextInput
          className="rounded-lg border border-input px-3.5 py-2.5 text-base text-foreground"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => setQuery(text.trim())}
          placeholder="Search messages"
          placeholderClassName="text-muted-foreground"
          returnKeyType="search"
          autoCorrect={false}
        />
      </View>
      <FlatList
        data={searchQuery.data?.results ?? []}
        keyExtractor={(result) => result.messageId}
        renderItem={({ item }) => renderItem(item)}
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
