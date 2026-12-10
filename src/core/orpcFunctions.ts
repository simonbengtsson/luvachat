import type { RouterClient } from "@orpc/server"
import { RPCHandler } from "@orpc/server/fetch"
import { ResponseHeadersPlugin } from "@orpc/server/plugins"
import { getActivity } from "./orpc/activity"
import {
  createConversation,
  deleteConversation,
  getConversationById,
  getConversations,
  getDirectConversationByMemberIds,
  markConversationViewed,
  setConversationNotificationLevel,
} from "./orpc/conversations"
import {
  getMessages,
  searchMessages,
  getThreads,
  markThreadViewed,
  sendDirectMessage,
  sendMessage,
  toggleMessageReaction,
} from "./orpc/messages"
import {
  deleteDevicePushToken,
  deletePushSubscription,
  getVapidPublicKey,
  registerDevicePushToken,
  savePushSubscription,
} from "./orpc/push"
import {
  getSession,
  getSidebarSession,
  getWorkspaceMembers,
  revokeAuthToken,
  setProfileName,
  switchDevUser,
} from "./orpc/session"

export const orpcRouter = {
  getActivity,
  getConversations,
  getConversationById,
  createConversation,
  deleteConversation,
  getMessages,
  searchMessages,
  getThreads,
  sendMessage,
  toggleMessageReaction,
  getDirectConversationByMemberIds,
  sendDirectMessage,
  markConversationViewed,
  setConversationNotificationLevel,
  markThreadViewed,
  getVapidPublicKey,
  savePushSubscription,
  deletePushSubscription,
  registerDevicePushToken,
  deleteDevicePushToken,
}

export const orpcHandler = new RPCHandler(orpcRouter)

// Handled directly in the worker (before the session check) since they don't
// need the database and must work without a valid session.
export const sessionOrpcRouter = {
  getSession,
  getSidebarSession,
  getWorkspaceMembers,
  switchDevUser,
  revokeAuthToken,
  setProfileName,
}

export const sessionOrpcHandler = new RPCHandler(sessionOrpcRouter, {
  plugins: [new ResponseHeadersPlugin()],
})

// Typed client for all /sync/orpc procedures (shared with the native app)
export type AppRpcClient = RouterClient<
  typeof orpcRouter & typeof sessionOrpcRouter
>
