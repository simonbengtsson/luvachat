import type { EnrichedMessage, Member } from "@/data/types"
import { getCredentials } from "@/lib/auth"
import { Image } from "expo-image"
import { Text, View } from "react-native"

type MessageItemProps = {
  message: EnrichedMessage
  author: Member | undefined
  // Consecutive messages from the same author are grouped without a header
  showHeader: boolean
}

export function MessageItem({ message, author, showHeader }: MessageItemProps) {
  const name = author?.name ?? message.userId

  return (
    <View className={showHeader ? "flex-row gap-3 px-4 pt-3" : "flex-row gap-3 px-4"}>
      <View className="w-9">
        {showHeader && <Avatar name={name} imageUrl={author?.imageUrl} />}
      </View>
      <View className="flex-1 pb-1">
        {showHeader && (
          <View className="flex-row items-baseline gap-2">
            <Text className="font-semibold text-foreground">{name}</Text>
            <Text className="text-xs text-muted-foreground">
              {formatTime(message.createdAt)}
            </Text>
          </View>
        )}
        {/* Content is Markdown, rendered as plain text for now */}
        {message.content.length > 0 && (
          <Text selectable className="text-base leading-snug text-foreground">
            {message.content}
          </Text>
        )}
        {message.attachments.map((attachment) =>
          attachment.contentType.startsWith("image/") ? (
            <Image
              key={attachment.id}
              source={{ uri: getAssetUrl(attachment.storageKey) }}
              style={{ width: 240, height: 180, borderRadius: 8, marginTop: 4 }}
              contentFit="cover"
            />
          ) : (
            <Text key={attachment.id} className="mt-1 text-sm text-muted-foreground">
              📎 {attachment.fileName}
            </Text>
          ),
        )}
        {message.reactions.length > 0 && (
          <View className="mt-1 flex-row flex-wrap gap-1">
            {message.reactions.map((reaction) => (
              <View
                key={reaction.emoji}
                className={
                  reaction.reactedByCurrentUser
                    ? "flex-row gap-1 rounded-full border border-primary bg-accent px-2 py-0.5"
                    : "flex-row gap-1 rounded-full border border-border px-2 py-0.5"
                }
              >
                <Text className="text-sm">{reaction.emoji}</Text>
                <Text className="text-sm text-muted-foreground">{reaction.count}</Text>
              </View>
            ))}
          </View>
        )}
        {message.threadReplyCount > 0 && (
          <Text className="mt-1 text-sm font-medium text-primary">
            {message.threadReplyCount}{" "}
            {message.threadReplyCount === 1 ? "reply" : "replies"}
          </Text>
        )}
      </View>
    </View>
  )
}

function Avatar({ name, imageUrl }: { name: string; imageUrl?: string | null }) {
  if (imageUrl) {
    return (
      <Image source={{ uri: imageUrl }} style={{ width: 36, height: 36, borderRadius: 8 }} />
    )
  }
  return (
    <View className="size-9 items-center justify-center rounded-lg bg-muted">
      <Text className="font-medium text-muted-foreground">
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  )
}

function getAssetUrl(storageKey: string) {
  const path = storageKey.split("/").map(encodeURIComponent).join("/")
  return new URL(`/assets/${path}`, getCredentials()!.serverUrl).toString()
}

function formatTime(createdAt: string) {
  return new Date(createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })
}
