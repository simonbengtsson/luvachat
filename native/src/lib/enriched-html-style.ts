import type { HtmlStyle } from "react-native-enriched-html"
import { useThemeColors } from "./theme"

// Styles for message HTML, shared by the composer and the message list
export function useEnrichedHtmlStyle() {
  const colors = useThemeColors()

  return {
    a: { color: colors.mention, textDecorationLine: "underline" },
    mention: {
      color: colors.mention,
      backgroundColor: colors.mentionBackground,
      textDecorationLine: "none",
      borderRadius: 4,
    },
    code: { color: colors.foreground, backgroundColor: colors.muted },
    codeblock: {
      color: colors.foreground,
      backgroundColor: colors.muted,
      borderRadius: 6,
    },
    blockquote: {
      borderColor: colors.border,
      borderWidth: 3,
      gapWidth: 10,
      color: colors.mutedForeground,
    },
    ul: { bulletColor: colors.foreground, marginLeft: 4, gapWidth: 8 },
    ol: { markerColor: colors.foreground, marginLeft: 4, gapWidth: 8 },
  } satisfies HtmlStyle
}
