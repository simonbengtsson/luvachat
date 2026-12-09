// React Native Web has no Alert, so use the browser's dialog
export function confirmDestructive(title: string, _actionLabel: string) {
  return Promise.resolve(window.confirm(title))
}
