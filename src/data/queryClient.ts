import { focusManager, QueryClient } from "@tanstack/react-query"
import { AppState, Platform } from "react-native"

export const queryClient = new QueryClient()

// Refetch when the app returns to the foreground (web handles this itself)
if (Platform.OS !== "web") {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener("change", (state) =>
      handleFocus(state === "active"),
    )
    return () => subscription.remove()
  })
}
