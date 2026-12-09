import "../global.css"

import { StatusPage } from "@/components/status-page"
import { queryClient } from "@/data/queryClient"
import { useCredentials } from "@/lib/auth"
import { KeyboardProvider } from "@/lib/keyboard-provider"
import { NAV_THEME } from "@/lib/theme"
import { QueryClientProvider } from "@tanstack/react-query"
import { Stack, ThemeProvider, type ErrorBoundaryProps } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { AlertCircleIcon } from "lucide-react-native"
import { useColorScheme } from "nativewind"
import { iconWithClassName } from "@/lib/icons"

iconWithClassName(AlertCircleIcon)

// Shown instead of the app when rendering throws
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <StatusPage
      icon={AlertCircleIcon}
      title="Something went wrong"
      message="Something went wrong. Please try again."
      details={__DEV__ ? error.message : undefined}
      action={{ label: "Try again", onPress: retry }}
    />
  )
}

export default function RootLayout() {
  const { colorScheme } = useColorScheme()
  const isSignedIn = Boolean(useCredentials())

  return (
    <KeyboardProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={NAV_THEME[colorScheme ?? "light"]}>
          <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={isSignedIn}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
            <Stack.Protected guard={!isSignedIn}>
              <Stack.Screen name="sign-in" />
            </Stack.Protected>
            <Stack.Screen name="+not-found" />
          </Stack>
        </ThemeProvider>
      </QueryClientProvider>
    </KeyboardProvider>
  )
}
