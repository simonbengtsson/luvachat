import { useEffect, useState } from "react"
import { Keyboard, Platform } from "react-native"

export function useKeyboardVisible() {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    // iOS has "will" events, so the change lines up with the keyboard animation
    const prefix = Platform.OS === "ios" ? "keyboardWill" : "keyboardDid"
    const show = Keyboard.addListener(`${prefix}Show`, () => setIsVisible(true))
    const hide = Keyboard.addListener(`${prefix}Hide`, () => setIsVisible(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  return isVisible
}
