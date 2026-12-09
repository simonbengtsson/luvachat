// Push notifications are iOS only for now (push-notifications.ios.ts): Android
// needs FCM, and Web Push for the web build isn't ported yet
export function usePushNotifications() {}

export function useNotificationPermission() {
  return { canAsk: false, enable: async () => {} }
}

export async function unregisterPushNotifications() {}
