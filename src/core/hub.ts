// The global hub (the luvaflare project, shared with the other Luva apps):
// workspace setup and management, and the push notification relay.
// LUVACHAT_HUB_URL overrides it, e.g. for a fork that publishes its own app.
export type HubEnv = { LUVACHAT_HUB_URL?: string }

export function getHubUrl(env: HubEnv) {
  return env.LUVACHAT_HUB_URL ?? "https://luvaflare.flown.io"
}
