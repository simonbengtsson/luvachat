import { Platform, useWindowDimensions } from "react-native"

// Sidebar next to the page from this width (Tailwind md), otherwise the
// sidebar is the start page of a stack
export function useIsWideLayout() {
  return useWindowDimensions().width >= 768
}

// Spread on scroll views so content isn't hidden under the navigation header.
// It's iOS only, and the key must be left out elsewhere: on web some
// components (like LegendList) pass it on to a DOM element even when
// undefined, which React warns about.
export const automaticContentInset =
  Platform.OS === "ios"
    ? { contentInsetAdjustmentBehavior: "automatic" as const }
    : {}
