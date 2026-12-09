import { queryClient } from "@/data/queryClient"
import { useQuery } from "@tanstack/react-query"
import * as Application from "expo-application"
import * as Notifications from "expo-notifications"
import { router, type Href } from "expo-router"
import { useEffect } from "react"
import { orpcClient } from "./orpc"

// Show notifications as banners while the app is open too
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

const permissionQueryKey = ["notification-permission"]

// Keeps the device registered with the server (APNs) and
// opens the conversation or thread of a tapped notification
export function usePushNotifications() {
  const lastResponse = Notifications.useLastNotificationResponse()

  // Re-register on every launch so the server always has the current token
  useEffect(() => {
    void Notifications.getPermissionsAsync().then((permission) => {
      if (permission.granted) return registerForPushNotifications()
    })
  }, [])

  useEffect(() => {
    // The server sends `url` as a custom APNs key
    const url = lastResponse?.notification.request.content.data?.url
    if (typeof url !== "string") return
    Notifications.clearLastNotificationResponse()
    router.push(url as Href)
  }, [lastResponse])
}

// Whether to offer turning on notifications (not asked yet), and doing so
export function useNotificationPermission() {
  const { data } = useQuery({
    queryKey: permissionQueryKey,
    queryFn: () => Notifications.getPermissionsAsync(),
  })

  return {
    canAsk: data?.status === "undetermined",
    enable: async () => {
      const permission = await Notifications.requestPermissionsAsync()
      queryClient.setQueryData(permissionQueryKey, permission)
      if (permission.granted) await registerForPushNotifications()
    },
  }
}

// Before signing out, so the device stops getting this user's notifications
export async function unregisterPushNotifications() {
  const permission = await Notifications.getPermissionsAsync()
  if (!permission.granted) return
  const token = await Notifications.getDevicePushTokenAsync()
  await orpcClient.deleteDevicePushToken({ token: token.data })
}

async function registerForPushNotifications() {
  const token = await Notifications.getDevicePushTokenAsync()
  await orpcClient.registerDevicePushToken({
    token: token.data,
    environment: await getPushEnvironment(),
  })
}

// Development builds use the APNs sandbox. TestFlight and App Store builds have
// no embedded provisioning profile, so they return null and use production.
async function getPushEnvironment() {
  const environment =
    await Application.getIosPushNotificationServiceEnvironmentAsync()
  return environment ?? (__DEV__ ? "development" : "production")
}
