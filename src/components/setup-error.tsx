import { StatusPage } from "@/components/status-page"
import type { AppErrorView } from "@/data/types"
import { iconWithClassName } from "@/lib/icons"
import { AlertCircleIcon } from "lucide-react-native"
import { Linking } from "react-native"

iconWithClassName(AlertCircleIcon)

// Shown when the server is misconfigured, e.g. missing Cloudflare Access settings
export function SetupError({ error }: { error: AppErrorView }) {
  return (
    <StatusPage
      icon={AlertCircleIcon}
      title={error.title}
      message={error.message}
      action={
        error.action
          ? {
              label: error.action.label,
              onPress: () => Linking.openURL(error.action!.href),
            }
          : undefined
      }
    />
  )
}
