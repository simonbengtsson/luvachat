import { Avatar } from "@/components/avatar"
import type { EnrichedMessage, Member } from "@/data/types"
import { getCredentials } from "@/lib/auth"
import { formatTime } from "@/lib/format"
import { Image } from "expo-image"
import { useEnrichedHtmlStyle } from "@/lib/enriched-html-style"
import { useThemeColors } from "@/lib/theme"
import { Linking, Pressable, Text, View } from "react-native"
import { EnrichedText } from "react-native-enriched-html"

type MessageItemProps = {
  message: EnrichedMessage
  author: Member | undefined
  // Consecutive messages from the same author are grouped without a header
  showHeader: boolean
  onPressThread?: () => void
}

export function MessageItem({
  message,
  author,
  showHeader,
  onPressThread,
}: MessageItemProps) {
  const name = author?.name ?? message.userId

  return (
    <View
      className={
        showHeader ? "flex-row gap-3 px-4 pt-3" : "flex-row gap-3 px-4"
      }
    >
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
        {message.enrichedHtml ? (
          <MessageHtml html={message.enrichedHtml} />
        ) : (
          // Older messages (and the web editor's) show as plain text
          message.content.length > 0 && (
            <Text selectable className="text-base leading-snug text-foreground">
              {message.content}
            </Text>
          )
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
            <Text
              key={attachment.id}
              className="mt-1 text-sm text-muted-foreground"
            >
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
                <Text className="text-sm text-muted-foreground">
                  {reaction.count}
                </Text>
              </View>
            ))}
          </View>
        )}
        {onPressThread && message.threadReplyCount > 0 && (
          <Pressable onPress={onPressThread} className="mt-1 self-start">
            <Text className="text-sm font-medium text-primary">
              {message.threadReplyCount}{" "}
              {message.threadReplyCount === 1 ? "reply" : "replies"}
              {message.threadIsUnread ? " •" : ""}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

function getAssetUrl(storageKey: string) {
  const path = storageKey.split("/").map(encodeURIComponent).join("/")
  return new URL(`/assets/${path}`, getCredentials()!.serverUrl).toString()
}

function MessageHtml({ html }: { html: string }) {
  const colors = useThemeColors()
  const htmlStyle = useEnrichedHtmlStyle()

  return (
    <EnrichedText
      selectable
      style={{ fontSize: 16, lineHeight: 21, color: colors.foreground }}
      htmlStyle={htmlStyle}
      onLinkPress={({ url }) => Linking.openURL(url)}
    >
      {html}
    </EnrichedText>
  )
}
