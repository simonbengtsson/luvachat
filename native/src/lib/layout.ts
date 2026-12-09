import { useWindowDimensions } from "react-native"

// Sidebar next to the page from this width (Tailwind md), otherwise the
// sidebar is the start page of a stack
export function useIsWideLayout() {
  return useWindowDimensions().width >= 768
}
