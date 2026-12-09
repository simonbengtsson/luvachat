import type { LucideIcon } from "lucide-react-native"
import { cssInterop } from "nativewind"

// Lets lucide icons take a text color via className, e.g. "text-primary"
export function iconWithClassName(icon: LucideIcon) {
  cssInterop(icon, {
    className: { target: "style", nativeStyleToProp: { color: true } },
  })
}
