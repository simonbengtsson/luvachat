import { StatusPage } from "@/components/status-page"
import { iconWithClassName } from "@/lib/icons"
import { router } from "expo-router"
import { SearchXIcon } from "lucide-react-native"

iconWithClassName(SearchXIcon)

// Unknown links, e.g. an old notification or a mistyped web URL
export default function NotFoundScreen() {
  return (
    <StatusPage
      icon={SearchXIcon}
      title="Not found"
      message="This page does not exist."
      action={{ label: "Go to Luvachat", onPress: () => router.replace("/") }}
    />
  )
}
