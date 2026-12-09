import { DarkTheme, DefaultTheme, type Theme } from "expo-router"
import { useColorScheme } from "nativewind"

// Mirrors the CSS variables in src/global.css for React Navigation (headers,
// backgrounds) and the rich text components, which can't read CSS variables.
// mention is the color of @mentions and links.
export const THEME = {
  light: {
    background: "hsl(0 0% 100%)",
    foreground: "hsl(0 0% 3.9%)",
    card: "hsl(0 0% 100%)",
    primary: "hsl(0 0% 9%)",
    border: "hsl(0 0% 89.8%)",
    destructive: "hsl(0 84.2% 60.2%)",
    muted: "hsl(0 0% 96.1%)",
    mutedForeground: "hsl(0 0% 45.1%)",
    mention: "hsl(217 91% 50%)",
    mentionBackground: "hsl(217 91% 50% / 0.1)",
  },
  dark: {
    background: "hsl(0 0% 3.9%)",
    foreground: "hsl(0 0% 98%)",
    card: "hsl(0 0% 9%)",
    primary: "hsl(0 0% 83.1%)",
    border: "hsl(0 0% 14.9%)",
    destructive: "hsl(0 72.2% 50.6%)",
    muted: "hsl(0 0% 14.9%)",
    mutedForeground: "hsl(0 0% 63.9%)",
    mention: "hsl(213 94% 68%)",
    mentionBackground: "hsl(213 94% 68% / 0.15)",
  },
}

export function useThemeColors() {
  const { colorScheme } = useColorScheme()
  return THEME[colorScheme ?? "light"]
}

export const NAV_THEME: Record<"light" | "dark", Theme> = {
  light: {
    ...DefaultTheme,
    colors: {
      background: THEME.light.background,
      border: THEME.light.border,
      card: THEME.light.card,
      notification: THEME.light.destructive,
      primary: THEME.light.primary,
      text: THEME.light.foreground,
    },
  },
  dark: {
    ...DarkTheme,
    colors: {
      background: THEME.dark.background,
      border: THEME.dark.border,
      card: THEME.dark.card,
      notification: THEME.dark.destructive,
      primary: THEME.dark.primary,
      text: THEME.dark.foreground,
    },
  },
}
