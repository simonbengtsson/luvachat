import { Avatar } from "@/components/avatar"
import { useWorkspaceMembers } from "@/data/members"
import { useSidebarSession } from "@/data/session"
import {
  alertAttachmentsNotSetUp,
  pickFiles,
  pickImages,
  takePhoto,
  toAttachmentInput,
  type AttachmentInput,
  type PickedAttachment,
} from "@/lib/attachments"
import { useEnrichedHtmlStyle } from "@/lib/enriched-html-style"
import { iconWithClassName } from "@/lib/icons"
import { useThemeColors } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { Image } from "expo-image"
import {
  BoldIcon,
  CameraIcon,
  CodeIcon,
  FileIcon,
  ImageIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  PaperclipIcon,
  SendHorizontalIcon,
  StrikethroughIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react-native"
import { useRef, useState } from "react"
import { Platform, Pressable, ScrollView, Text, View } from "react-native"
import {
  EnrichedTextInput,
  type EnrichedTextInputInstance,
  type OnChangeStateEvent,
} from "react-native-enriched-html"

for (const icon of [
  BoldIcon,
  CameraIcon,
  CodeIcon,
  FileIcon,
  ImageIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  PaperclipIcon,
  SendHorizontalIcon,
  StrikethroughIcon,
  XIcon,
]) {
  iconWithClassName(icon)
}

const MAX_MENTION_SUGGESTIONS = 5

// Rich text composer (react-native-enriched-html). Sends the HTML, the server
// derives the plain text and @mentions from it.
export function MessageComposer({
  placeholder,
  onSend,
}: {
  placeholder: string
  onSend: (
    enrichedHtml: string,
    attachments: AttachmentInput[],
  ) => Promise<unknown>
}) {
  const inputRef = useRef<EnrichedTextInputInstance>(null)
  const [isEmpty, setIsEmpty] = useState(true)
  const [attachments, setAttachments] = useState<PickedAttachment[]>([])
  const [isSending, setIsSending] = useState(false)
  const canSend = (!isEmpty || attachments.length > 0) && !isSending
  const [styleState, setStyleState] = useState<OnChangeStateEvent>()
  // Text typed after @, or null when not mentioning
  const [mentionQuery, setMentionQuery] = useState<string | null>(null)
  const colors = useThemeColors()
  const htmlStyle = useEnrichedHtmlStyle()
  const { data: sidebarSession } = useSidebarSession()

  async function send() {
    const input = inputRef.current
    if (!canSend || !input) return
    const html = isEmpty ? "" : await input.getHTML()
    const sending = attachments
    input.setValue("")
    setAttachments([])
    // Uploads take a moment, so block sending them twice
    setIsSending(sending.length > 0)
    try {
      await onSend(html, await Promise.all(sending.map(toAttachmentInput)))
    } catch (error) {
      input.setValue(html)
      setAttachments(sending)
      throw error
    } finally {
      setIsSending(false)
    }
  }

  async function addAttachments(pick: () => Promise<PickedAttachment[]>) {
    if (sidebarSession?.attachmentsEnabled === false) {
      alertAttachmentsNotSetUp(sidebarSession.attachmentsSetupUrl)
      return
    }
    const picked = await pick()
    setAttachments((current) => [...current, ...picked])
  }

  const formatButtons: {
    icon: LucideIcon
    label: string
    isActive?: boolean
    onPress: (input: EnrichedTextInputInstance) => void
  }[] = [
    {
      icon: BoldIcon,
      label: "Bold",
      isActive: styleState?.bold.isActive,
      onPress: (input) => input.toggleBold(),
    },
    {
      icon: ItalicIcon,
      label: "Italic",
      isActive: styleState?.italic.isActive,
      onPress: (input) => input.toggleItalic(),
    },
    {
      icon: StrikethroughIcon,
      label: "Strikethrough",
      isActive: styleState?.strikeThrough.isActive,
      onPress: (input) => input.toggleStrikeThrough(),
    },
    {
      icon: CodeIcon,
      label: "Code",
      isActive: styleState?.inlineCode.isActive,
      onPress: (input) => input.toggleInlineCode(),
    },
    {
      icon: ListIcon,
      label: "Bulleted list",
      isActive: styleState?.unorderedList.isActive,
      onPress: (input) => input.toggleUnorderedList(),
    },
    {
      icon: ListOrderedIcon,
      label: "Numbered list",
      isActive: styleState?.orderedList.isActive,
      onPress: (input) => input.toggleOrderedList(),
    },
  ]

  return (
    // The surrounding layout handles the keyboard and the bottom safe area
    <View className="border-t border-border bg-background px-3 pt-2">
      {mentionQuery !== null && (
        <MentionSuggestions
          query={mentionQuery}
          onSelect={(member) => {
            inputRef.current?.setMention("@", `@${member.name}`, {
              "data-user-id": member.id,
            })
            setMentionQuery(null)
          }}
        />
      )}
      {attachments.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-2"
          contentContainerClassName="gap-2"
        >
          {attachments.map((attachment) => (
            <View key={attachment.uri}>
              {attachment.contentType.startsWith("image/") ? (
                <Image
                  source={{ uri: attachment.uri }}
                  style={{ width: 64, height: 64, borderRadius: 8 }}
                  contentFit="cover"
                />
              ) : (
                <View className="h-16 w-40 flex-row items-center gap-2 rounded-lg border border-border px-2.5 pr-7">
                  <FileIcon size={18} className="text-muted-foreground" />
                  <Text
                    numberOfLines={2}
                    className="shrink text-xs text-foreground"
                  >
                    {attachment.fileName}
                  </Text>
                </View>
              )}
              <Pressable
                onPress={() =>
                  setAttachments((current) =>
                    current.filter((item) => item !== attachment),
                  )
                }
                accessibilityLabel={`Remove ${attachment.fileName}`}
                hitSlop={8}
                className="absolute right-1 top-1 size-5 items-center justify-center rounded-full bg-black/60"
              >
                <XIcon size={12} className="text-white" />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
      <View className="flex-row items-end gap-2">
        <View className="min-h-10 flex-1 justify-center rounded-2xl border border-input px-3.5 py-2">
          <EnrichedTextInput
            ref={inputRef}
            placeholder={placeholder}
            placeholderTextColor={colors.mutedForeground}
            cursorColor={colors.foreground}
            selectionColor={colors.mention}
            style={{ fontSize: 16, color: colors.foreground, maxHeight: 112 }}
            htmlStyle={htmlStyle}
            mentionIndicators={["@"]}
            onChangeText={(event) =>
              setIsEmpty(!event.nativeEvent.value.trim())
            }
            onChangeState={(event) => setStyleState(event.nativeEvent)}
            onStartMention={() => setMentionQuery("")}
            onChangeMention={(event) => setMentionQuery(event.text)}
            onEndMention={() => setMentionQuery(null)}
            // Enter sends on web, the keyboard's return adds a new line on mobile
            submitBehavior={Platform.OS === "web" ? "submit" : "newline"}
            onSubmitEditing={() => void send()}
          />
        </View>
        <Pressable
          className={cn(
            "size-10 items-center justify-center rounded-full bg-primary",
            !canSend && "opacity-40",
          )}
          disabled={!canSend}
          onPress={send}
          accessibilityLabel="Send message"
        >
          <SendHorizontalIcon size={18} className="text-primary-foreground" />
        </Pressable>
      </View>
      <View className="mt-1.5 flex-row gap-1">
        <Pressable
          accessibilityLabel="Add photos"
          onPress={() => addAttachments(pickImages)}
          className="rounded-md p-1.5 active:bg-accent"
        >
          <ImageIcon size={18} className="text-muted-foreground" />
        </Pressable>
        <Pressable
          accessibilityLabel="Attach files"
          onPress={() => addAttachments(pickFiles)}
          className="rounded-md p-1.5 active:bg-accent"
        >
          <PaperclipIcon size={18} className="text-muted-foreground" />
        </Pressable>
        {Platform.OS !== "web" && (
          <Pressable
            accessibilityLabel="Take photo"
            onPress={() => addAttachments(takePhoto)}
            className="rounded-md p-1.5 active:bg-accent"
          >
            <CameraIcon size={18} className="text-muted-foreground" />
          </Pressable>
        )}
        <View className="mx-1 my-1.5 w-px bg-border" />
        {formatButtons.map(({ icon: Icon, label, isActive, onPress }) => (
          <Pressable
            key={label}
            accessibilityLabel={label}
            accessibilityState={{ selected: isActive }}
            onPress={() => inputRef.current && onPress(inputRef.current)}
            className={cn(
              "rounded-md p-1.5 active:bg-accent",
              isActive && "bg-accent",
            )}
          >
            <Icon
              size={18}
              className={isActive ? "text-foreground" : "text-muted-foreground"}
            />
          </Pressable>
        ))}
      </View>
    </View>
  )
}

// Members matching the text typed after @
function MentionSuggestions({
  query,
  onSelect,
}: {
  query: string
  onSelect: (member: { id: string; name: string }) => void
}) {
  const { data: members = [] } = useWorkspaceMembers()
  const matches = members
    .filter((member) => member.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, MAX_MENTION_SUGGESTIONS)

  if (matches.length === 0) return null

  return (
    <View className="mb-2 overflow-hidden rounded-lg border border-border">
      {matches.map((member) => (
        <Pressable
          key={member.id}
          onPress={() => onSelect(member)}
          className="flex-row items-center gap-2.5 px-3 py-2 active:bg-accent"
        >
          <Avatar name={member.name} imageUrl={member.imageUrl} size={24} />
          <Text className="text-base text-foreground">{member.name}</Text>
        </Pressable>
      ))}
    </View>
  )
}
