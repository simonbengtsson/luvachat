import type { User } from "./schema"

// The KV namespace Luvaflare binds to every install in an account for data
// the hub and the apps share (see the luvaflare README). Installs without
// the hub don't have it.
export type LuvaflareKvEnv = { LUVAFLARE_KV?: KVNamespace }

type SeenMetadata = { lastSeen: string; name?: string }
type InstallMetadata = { lastUsedAt?: string } & Record<string, unknown>

// Records that the user opened this install (seen/<email>/<install>) and
// when the install was last used (lastUsedAt on installs/<install>). At most
// once a day each (or when the name changes), since the KV free tier allows
// 1,000 writes a day. install is the worker name, e.g. luvachat-acme.
export async function recordVisit(
  env: LuvaflareKvEnv,
  install: string,
  user: User,
) {
  const kv = env.LUVAFLARE_KV
  if (!kv) return

  const now = new Date().toISOString()
  const isToday = (date: string | undefined) =>
    date?.slice(0, 10) === now.slice(0, 10)

  const seenKey = `seen/${user.email.toLowerCase()}/${install}`
  const installKey = `installs/${install}`
  const [seen, entry] = await Promise.all([
    kv.getWithMetadata<SeenMetadata>(seenKey),
    kv.getWithMetadata<InstallMetadata>(installKey),
  ])

  const name = user.name ?? undefined
  if (!isToday(seen.metadata?.lastSeen) || seen.metadata?.name !== name) {
    await kv.put(seenKey, "", { metadata: { lastSeen: now, name } })
  }
  // The hub writes the entry on install, so keep its fields
  if (entry.metadata && !isToday(entry.metadata.lastUsedAt)) {
    await kv.put(installKey, "", {
      metadata: { ...entry.metadata, lastUsedAt: now },
    })
  }
}
