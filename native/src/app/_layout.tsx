import "../global.css"

import { queryClient } from "@/data/queryClient"
import { useCredentials } from "@/lib/auth"
import { NAV_THEME } from "@/lib/theme"
import { QueryClientProvider } from "@tanstack/react-query"
import { Stack, ThemeProvider } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useColorScheme } from "nativewind"

export default function RootLayout() {
  const { colorScheme } = useColorScheme()
  const isSignedIn = Boolean(useCredentials())

  return (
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
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
