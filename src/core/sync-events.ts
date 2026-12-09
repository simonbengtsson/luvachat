import { z } from "zod"
import { EnrichedMessage } from "./models"

export type ServerEvent = z.infer<typeof ServerEventSchema>
export const ServerEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("workspaceUpdated"),
  }),
  z.object({
    type: z.literal("messageCreated"),
    message: EnrichedMessage,
  }),
  z.object({
    type: z.literal("messageUpdated"),
    // reactedByCurrentUser in message is for this user, who changed it
    actorUserId: z.string(),
    message: EnrichedMessage,
  }),
])
