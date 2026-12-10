import { Avatar } from "@/components/avatar"
import type { EnrichedMessage, Member } from "@/data/types"
import { getFileSource, openAttachments } from "@/lib/files"
import { formatFileSize, formatTime } from "@/lib/format"
import { Image } from "expo-image"
import { useEnrichedHtmlStyle } from "@/lib/enriched-html-style"
import { useThemeColors } from "@/lib/theme"
import { ReactionHoverButton } from "@/components/reaction-hover-button"
import { useToggleReaction } from "@/data/reactions"
import { cn } from "@/lib/utils"
import { useState } from "react"
import * as Haptics from "expo-haptics"
import { Linking, Platform, Pressable, Text, View } from "react-native"
import { EnrichedText } from "react-native-enriched-html"
import { FileIcon } from "lucide-react-native"
import { iconWithClassName } from "@/lib/icons"

iconWithClassName(FileIcon)

type MessageItemProps = {
  message: EnrichedMessage
  author: Member | undefined
  // Consecutive messages from the same author are grouped without a header
  showHeader: boolean
  onPressThread?: () => void
  // Opens the reactions sheet (mobile, web uses a hover button)
  onLongPress?: () => void
}

export function MessageItem({
  message,
  author,
  showHeader,
  onPressThread,
  onLongPress,
}: MessageItemProps) {
  const name = author?.name ?? message.userId
  const toggleReaction = useToggleReaction()
  const isWeb = Platform.OS === "web"
  const [isHovered, setIsHovered] = useState(false)
  const [isReactionsOpen, setIsReactionsOpen] = useState(false)

  return (
    <Pressable
      onLongPress={
        isWeb
          ? undefined
          : () => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
              onLongPress?.()
            }
      }
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      className={cn(
        "flex-row gap-3 px-4",
        showHeader && "pt-3",
        isWeb
          ? (isHovered || isReactionsOpen) && "bg-accent/50"
          : "active:bg-accent/50",
      )}
    >
      {isWeb && (isHovered || isReactionsOpen) && (
        <View className="absolute inset-y-0 right-4 z-10 justify-center">
          <ReactionHoverButton
            message={message}
            onOpenChange={setIsReactionsOpen}
          />
        </View>
      )}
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
            <Text
              selectable={Platform.OS === "web"}
              className="text-base leading-snug text-foreground"
            >
              {message.content}
            </Text>
          )
        )}
        <MessageAttachments attachments={message.attachments} />
        {message.reactions.length > 0 && (
          <View className="mt-1 flex-row flex-wrap gap-1">
            {message.reactions.map((reaction) => (
              <Pressable
                key={reaction.emoji}
                accessibilityLabel={`${reaction.emoji} ${reaction.count}`}
                accessibilityState={{ selected: reaction.reactedByCurrentUser }}
                onPress={() =>
                  toggleReaction.mutate({
                    messageId: message.id,
                    emoji: reaction.emoji,
                  })
                }
                className={
                  reaction.reactedByCurrentUser
                    ? "flex-row gap-1 rounded-full border border-primary bg-accent px-2 py-0.5"
                    : "flex-row gap-1 rounded-full border border-border px-2 py-0.5 active:bg-accent"
                }
              >
                <Text className="text-sm">{reaction.emoji}</Text>
                <Text className="text-sm text-muted-foreground">
                  {reaction.count}
                </Text>
              </Pressable>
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
    </Pressable>
  )
}

// Native sends its bearer token, web the session cookies
// Images open in Quick Look (swipeable between the message's images), other
// files in the system viewer or share sheet (a new tab on web)
function MessageAttachments({
  attachments,
}: {
  attachments: EnrichedMessage["attachments"]
}) {
  const images = attachments.filter((attachment) =>
    attachment.contentType.startsWith("image/"),
  )
  const files = attachments.filter((attachment) => !images.includes(attachment))

  return (
    <>
      {images.length > 0 && (
        <View className="mt-1 flex-row flex-wrap gap-1">
          {images.map((image, index) => (
            <Pressable
              key={image.id}
              onPress={() => openAttachments(images, index)}
              accessibilityLabel={`Open ${image.fileName}`}
              className="active:opacity-80"
            >
              <Image
                source={getFileSource(image.storageKey)}
                style={{
                  width: images.length === 1 ? 240 : 116,
                  height: images.length === 1 ? 180 : 116,
                  borderRadius: 8,
                }}
                contentFit="cover"
              />
            </Pressable>
          ))}
        </View>
      )}
      {files.map((file) => (
        <Pressable
          key={file.id}
          onPress={() => openAttachments([file], 0)}
          accessibilityLabel={`Open ${file.fileName}`}
          className="mt-1 max-w-72 flex-row items-center gap-2.5 self-start rounded-lg border border-border px-3 py-2 active:bg-accent"
        >
          <FileIcon size={20} className="text-muted-foreground" />
          <View className="min-w-0 shrink">
            <Text numberOfLines={1} className="text-sm font-medium text-foreground">
              {file.fileName}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {formatFileSize(file.sizeBytes)}
            </Text>
          </View>
        </Pressable>
      ))}
    </>
  )
}

function MessageHtml({ html }: { html: string }) {
  const colors = useThemeColors()
  const htmlStyle = useEnrichedHtmlStyle()

  return (
    <EnrichedText
      // On mobile, long-press opens the reactions sheet (with Copy text)
      selectable={Platform.OS === "web"}
      style={{ fontSize: 16, lineHeight: 21, color: colors.foreground }}
      htmlStyle={htmlStyle}
      onLinkPress={({ url }) => Linking.openURL(url)}
    >
      {html}
    </EnrichedText>
  )
}
