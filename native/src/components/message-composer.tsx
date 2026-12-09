import { Avatar } from "@/components/avatar"
import { useWorkspaceMembers } from "@/data/members"
import { useEnrichedHtmlStyle } from "@/lib/enriched-html-style"
import { iconWithClassName } from "@/lib/icons"
import { useThemeColors } from "@/lib/theme"
import { useKeyboardVisible } from "@/lib/use-keyboard-visible"
import { cn } from "@/lib/utils"
import {
  BoldIcon,
  CodeIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  SendHorizontalIcon,
  StrikethroughIcon,
  type LucideIcon,
} from "lucide-react-native"
import { useRef, useState } from "react"
import { Platform, Pressable, Text, View } from "react-native"
import {
  EnrichedTextInput,
  type EnrichedTextInputInstance,
  type OnChangeStateEvent,
} from "react-native-enriched-html"
import { useSafeAreaInsets } from "react-native-safe-area-context"

for (const icon of [
  BoldIcon,
  CodeIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  SendHorizontalIcon,
  StrikethroughIcon,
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
  onSend: (enrichedHtml: string) => Promise<unknown>
}) {
  const inputRef = useRef<EnrichedTextInputInstance>(null)
  const [isEmpty, setIsEmpty] = useState(true)
  const [styleState, setStyleState] = useState<OnChangeStateEvent>()
  // Text typed after @, or null when not mentioning
  const [mentionQuery, setMentionQuery] = useState<string | null>(null)
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardVisible()
  const colors = useThemeColors()
  const htmlStyle = useEnrichedHtmlStyle()

  async function send() {
    const input = inputRef.current
    if (isEmpty || !input) return
    const html = await input.getHTML()
    input.setValue("")
    try {
      await onSend(html)
    } catch (error) {
      input.setValue(html)
      throw error
    }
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
    <View
      className="border-t border-border bg-background px-3 pt-2"
      // Clear the home indicator, except when the keyboard covers it
      style={{
        paddingBottom: isKeyboardVisible ? 8 : Math.max(insets.bottom, 8),
      }}
    >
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
            isEmpty && "opacity-40",
          )}
          disabled={isEmpty}
          onPress={send}
          accessibilityLabel="Send message"
        >
          <SendHorizontalIcon size={18} className="text-primary-foreground" />
        </Pressable>
      </View>
      <View className="mt-1.5 flex-row gap-1">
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
