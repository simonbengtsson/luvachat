import { StatusPage } from "@/components/status-page"
import { queryClient } from "@/data/queryClient"
import { iconWithClassName } from "@/lib/icons"
import type { ErrorBoundaryProps } from "expo-router"
import { AlertCircleIcon } from "lucide-react-native"

iconWithClassName(AlertCircleIcon)

// Shown instead of a route when rendering throws, including queries that fail
// before they have data (see throwOnError in src/data/queryClient.ts). Routes
// re-export it as ErrorBoundary.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <StatusPage
      icon={AlertCircleIcon}
      title="Something went wrong"
      message="Something went wrong. Please try again."
      action={{
        label: "Try again",
        onPress: () => {
          // Failed queries would otherwise throw again straight away
          queryClient.resetQueries({
            predicate: (query) => query.state.status === "error",
          })
          retry()
        },
      }}
    />
  )
}
