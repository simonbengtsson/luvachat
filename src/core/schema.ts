import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core"

// Database schema
// - messages
// - message_attachments
// - message_mentions
// - message_reactions
// - activity_events
// - conversations
// - conversation_members
// - thread_members
// - push_subscriptions
// - device_push_tokens
// - kv
// - auth_tokens
// - users

export type Message = typeof messagesTable.$inferSelect
export const messagesTable = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id),
    threadRootMessageId: text("thread_root_message_id").references(
      (): AnySQLiteColumn => messagesTable.id,
      {
        onDelete: "cascade",
      },
    ),
    // Plain text (search, notifications, previews), derived from enrichedHtml
    // when that's set
    content: text("content").notNull(),
    // Legacy rich text from the TanStack web editor
    tiptapJson: text("tiptap_json"),
    // Rich text from react-native-enriched-html, sanitized by the server
    enrichedHtml: text("enriched_html"),
    createdAt: text("created_at").notNull(),
    userId: text("user_id").notNull(),
  },
  (table) => [
    index("messages_conversation_thread_root_created_at_idx").on(
      table.conversationId,
      table.threadRootMessageId,
      table.createdAt,
    ),
    index("messages_thread_root_created_at_idx").on(
      table.threadRootMessageId,
      table.createdAt,
    ),
  ],
)

export type MessageAttachment = typeof messageAttachmentsTable.$inferSelect
export const messageAttachmentsTable = sqliteTable(
  "message_attachments",
  {
    id: text("id").primaryKey(),
    messageId: text("message_id")
      .notNull()
      .references(() => messagesTable.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("message_attachments_message_created_at_idx").on(
      table.messageId,
      table.createdAt,
    ),
  ],
)

export type Conversation = typeof conversationsTable.$inferSelect
export const conversationsTable = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  type: text("type").notNull(), // channel | direct | group
  name: text("name"),
  createdAt: text("created_at").notNull(),
})

export type ConversationMember = typeof conversationMembersTable.$inferSelect
// Membership rows also carry per-user conversation state such as lastViewedAt.
export const conversationMembersTable = sqliteTable(
  "conversation_members",
  {
    id: text("id").primaryKey(), // userId_conversationId
    userId: text("user_id").notNull(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id),
    joinedAt: text("joined_at").notNull(),
    lastViewedAt: text("last_viewed_at"),
    notificationLevel: text("notification_level").notNull().default("all"), // all | muted
  },
  (table) => [
    index("conversation_members_conversation_user_idx").on(
      table.conversationId,
      table.userId,
    ),
    index("conversation_members_user_conversation_idx").on(
      table.userId,
      table.conversationId,
    ),
  ],
)

export type ThreadMember = typeof threadMembersTable.$inferSelect
export const threadMembersTable = sqliteTable(
  "thread_members",
  {
    id: text("id").primaryKey(), // userId_threadRootMessageId
    userId: text("user_id").notNull(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id),
    threadRootMessageId: text("thread_root_message_id")
      .notNull()
      .references(() => messagesTable.id, { onDelete: "cascade" }),
    joinedAt: text("joined_at").notNull(),
    lastViewedAt: text("last_viewed_at"),
  },
  (table) => [
    index("thread_members_conversation_user_idx").on(
      table.conversationId,
      table.userId,
    ),
    index("thread_members_thread_root_user_idx").on(
      table.threadRootMessageId,
      table.userId,
    ),
    uniqueIndex("thread_members_user_thread_root_idx").on(
      table.userId,
      table.threadRootMessageId,
    ),
  ],
)

export type MessageMention = typeof messageMentionsTable.$inferSelect
export const messageMentionsTable = sqliteTable(
  "message_mentions",
  {
    id: text("id").primaryKey(),
    messageId: text("message_id")
      .notNull()
      .references(() => messagesTable.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // user | everyone | here
    mentionedUserId: text("mentioned_user_id"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("message_mentions_message_created_at_idx").on(
      table.messageId,
      table.createdAt,
    ),
    index("message_mentions_user_created_at_idx").on(
      table.mentionedUserId,
      table.createdAt,
    ),
  ],
)

export type MessageReaction = typeof messageReactionsTable.$inferSelect
export const messageReactionsTable = sqliteTable(
  "message_reactions",
  {
    id: text("id").primaryKey(),
    messageId: text("message_id")
      .notNull()
      .references(() => messagesTable.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    emoji: text("emoji").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("message_reactions_message_id_idx").on(table.messageId),
    uniqueIndex("message_reactions_message_user_emoji_idx").on(
      table.messageId,
      table.userId,
      table.emoji,
    ),
  ],
)

export type ActivityEvent = typeof activityEventsTable.$inferSelect
export const activityEventsTable = sqliteTable(
  "activity_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    type: text("type").notNull(), // mention | reaction
    actorUserId: text("actor_user_id").notNull(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id),
    messageId: text("message_id")
      .notNull()
      .references(() => messagesTable.id, { onDelete: "cascade" }),
    sourceType: text("source_type").notNull(), // mention | reaction
    sourceId: text("source_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("activity_events_user_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("activity_events_message_id_idx").on(table.messageId),
    uniqueIndex("activity_events_user_source_idx").on(
      table.userId,
      table.sourceType,
      table.sourceId,
    ),
  ],
)

export type PushSubscriptionRecord = typeof pushSubscriptionsTable.$inferSelect
export const pushSubscriptionsTable = sqliteTable(
  "push_subscriptions",
  {
    endpoint: text("endpoint").primaryKey(),
    userId: text("user_id").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("push_subscriptions_user_idx").on(table.userId)],
)

// APNs device tokens of the native iOS app
export type DevicePushTokenRecord = typeof devicePushTokensTable.$inferSelect
export const devicePushTokensTable = sqliteTable(
  "device_push_tokens",
  {
    token: text("token").primaryKey(),
    userId: text("user_id").notNull(),
    environment: text("environment", {
      enum: ["development", "production"],
    }).notNull(), // APNs sandbox (development builds) or production
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("device_push_tokens_user_idx").on(table.userId)],
)

export type KvRecord = typeof kvTable.$inferSelect
export const kvTable = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
})

// Long-lived bearer tokens for native clients. Only a hash of the token is stored.
export const authTokensTable = sqliteTable(
  "auth_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("auth_tokens_user_idx").on(table.userId)],
)

// Members in Cloudflare Access mode. Added on first sign-in (id is the Access
// JWT sub) since Access decides who may sign in. name is null until the user
// has picked one.
export type User = typeof usersTable.$inferSelect
export const usersTable = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name"),
  imageUrl: text("image_url"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
})
