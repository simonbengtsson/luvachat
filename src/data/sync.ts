import { getCredentials } from "@/lib/auth"
import { useSyncExternalStore } from "react"
import { AppState } from "react-native"
import { activityQueryKey } from "./activity"
import { conversationsQueryKey } from "./conversations"
import { sessionQueryKey } from "./members"
import { queryClient } from "./queryClient"
import {
  applyMessageCreatedToCache,
  applyMessageUpdatedToCache,
} from "./realtimeCache"
import type { ServerEvent } from "./types"

export type SyncConnectionStatus =
  "disconnected" | "connecting" | "connected" | "reconnecting"

const RECONNECT_DELAY_MS = 3_000

// React Native's WebSocket accepts headers, which the DOM types don't declare
const NativeWebSocket = WebSocket as unknown as new (
  url: string,
  protocols: undefined,
  options: { headers: Record<string, string> },
) => WebSocket

let socket: WebSocket | null = null
let reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null
let hasConnectedOnce = false
let shouldReconnect = false
let status: SyncConnectionStatus = "disconnected"
const statusListeners = new Set<() => void>()

// Keeps a websocket to the worker open while signed in and applies server
// events to the query cache. Returns a cleanup function.
export function initializeSyncConnection(): () => void {
  shouldReconnect = true
  connectSocket()

  // Sockets are suspended in the background, so reconnect right away on resume
  const appStateSubscription = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      clearReconnectTimeout()
      connectSocket()
    }
  })

  return () => {
    shouldReconnect = false
    appStateSubscription.remove()
    clearReconnectTimeout()
    socket?.close(1000, "connection disposed")
    socket = null
    hasConnectedOnce = false
    setStatus("disconnected")
  }
}

export function useSyncConnectionStatus() {
  return useSyncExternalStore(
    (listener) => {
      statusListeners.add(listener)
      return () => statusListeners.delete(listener)
    },
    () => status,
  )
}

function connectSocket() {
  if (
    socket &&
    (socket.readyState === WebSocket.CONNECTING ||
      socket.readyState === WebSocket.OPEN)
  ) {
    return
  }

  const { serverUrl, token } = getCredentials()!
  const url = new URL("/sync", serverUrl)
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:"
  // Native sends the bearer token as a header (React Native specific option),
  // web relies on the session cookies.
  const ws = token
    ? new NativeWebSocket(url.toString(), undefined, {
        headers: { authorization: `Bearer ${token}` },
      })
    : new WebSocket(url.toString())
  socket = ws
  setStatus(hasConnectedOnce ? "reconnecting" : "connecting")

  ws.onopen = () => {
    if (socket !== ws) return
    hasConnectedOnce = true
    setStatus("connected")
  }

  ws.onmessage = (messageEvent) => {
    if (socket !== ws || typeof messageEvent.data !== "string") return
    handleServerEvent(JSON.parse(messageEvent.data) as ServerEvent)
  }

  ws.onclose = () => {
    if (socket !== ws) return
    socket = null
    if (shouldReconnect) {
      setStatus("reconnecting")
      scheduleReconnect()
    } else {
      setStatus("disconnected")
    }
  }
}

function handleServerEvent(event: ServerEvent) {
  if (event.type === "workspaceUpdated") {
    void queryClient.invalidateQueries({ queryKey: conversationsQueryKey })
  } else if (event.type === "messageCreated") {
    applyMessageCreatedToCache(queryClient, event.message)
  } else if (event.type === "messageUpdated") {
    const currentUserId = queryClient.getQueryData<{ id: string }>(
      sessionQueryKey,
    )?.id
    applyMessageUpdatedToCache(
      queryClient,
      event.message,
      event.actorUserId !== currentUserId,
    )
    void queryClient.invalidateQueries({ queryKey: activityQueryKey })
  }
}

function scheduleReconnect() {
  if (reconnectTimeoutId !== null) return
  reconnectTimeoutId = setTimeout(() => {
    reconnectTimeoutId = null
    if (shouldReconnect) connectSocket()
  }, RECONNECT_DELAY_MS)
}

function clearReconnectTimeout() {
  if (reconnectTimeoutId === null) return
  clearTimeout(reconnectTimeoutId)
  reconnectTimeoutId = null
}

function setStatus(next: SyncConnectionStatus) {
  if (status === next) return
  status = next
  statusListeners.forEach((listener) => listener())
}
