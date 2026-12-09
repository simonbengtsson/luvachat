import { Alert } from "react-native"

// Asks before a destructive action, resolving to whether to go ahead
export function confirmDestructive(title: string, actionLabel: string) {
  return new Promise<boolean>((resolve) => {
    Alert.alert(title, undefined, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: actionLabel, style: "destructive", onPress: () => resolve(true) },
    ])
  })
}
