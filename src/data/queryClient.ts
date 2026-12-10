import { focusManager, QueryClient } from "@tanstack/react-query"
import { AppState, Platform } from "react-native"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // One retry instead of three with backoff (about 7 seconds), so a failed
      // first load shows the error page quickly. Sync covers missed updates.
      retry: 1,
      // Show the route's ErrorBoundary only when there's nothing to show. A
      // failed background refetch keeps the cached data (sync fills it in).
      throwOnError: (_error, query) => query.state.data === undefined,
    },
  },
})

// Refetch when the app returns to the foreground (web handles this itself)
if (Platform.OS !== "web") {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener("change", (state) =>
      handleFocus(state === "active"),
    )
    return () => subscription.remove()
  })
}
