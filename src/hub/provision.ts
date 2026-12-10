// Creates (or updates) a Luvachat workspace on a user's Cloudflare account
// with their OAuth token: an R2 bucket, the web app as static assets, the
// workspace worker with its SyncObject Durable Object, and a workers.dev
// address. Every step can be
// rerun, so a failed attempt can simply be retried. Without Cloudflare Access
// settings the workspace runs in demo mode (Access setup comes next).
const API = "https://api.cloudflare.com/client/v4"

// Built by scripts/build-workspace-bundle.ts
export type WorkspaceBundle = {
  version: string
  compatibilityDate: string
  compatibilityFlags: string[]
  mainModule: string
  modules: { name: string; type: "esm" | "text"; content: string }[]
  migrations: { tag: string; new_sqlite_classes?: string[] }[]
  assetsConfig: Record<string, unknown>
  assets: {
    path: string
    hash: string
    size: number
    contentType: string
    base64: string
  }[]
}

export type ProvisionResult = {
  url: string | null
  steps: { label: string; ok: boolean; detail: string }[]
}

export function isValidWorkspaceSlug(slug: string) {
  return /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/.test(slug)
}

export async function provisionWorkspace(options: {
  token: string
  accountId: string
  slug: string
  bundle: WorkspaceBundle
}): Promise<ProvisionResult> {
  const { token, accountId, slug, bundle } = options
  const scriptName = `luvachat-${slug}`
  const bucketName = `luvachat-${slug}`
  const account = `/accounts/${accountId}`
  const api = createApi(token)
  const result: ProvisionResult = { url: null, steps: [] }

  const step = async (label: string, run: () => Promise<string>) => {
    try {
      result.steps.push({ label, ok: true, detail: await run() })
      return true
    } catch (error) {
      result.steps.push({ label, ok: false, detail: String(error) })
      return false
    }
  }

  let migrationTag: string | null = null
  const canInstall = await step("Check name", async () => {
    const scripts = await api<{ id: string; migration_tag?: string }[]>(
      "GET",
      `${account}/workers/scripts`,
    )
    const existing = scripts.find((script) => script.id === scriptName)
    if (!existing) {
      return `${scriptName} is available`
    }

    // Only ever overwrite workers that this installer created
    const settings = await api<{ bindings: { name: string }[] }>(
      "GET",
      `${account}/workers/scripts/${scriptName}/settings`,
    )
    if (!settings.bindings.some((binding) => binding.name === "LUVACHAT_VERSION")) {
      throw new Error(`${scriptName} already exists and isn't a Luvachat workspace`)
    }
    migrationTag = existing.migration_tag ?? null
    return `Updating existing workspace ${scriptName}`
  })
  if (!canInstall) {
    return result
  }

  const hasBucket = await step("Create R2 bucket", async () => {
    const buckets = await api<{ buckets: { name: string }[] }>(
      "GET",
      `${account}/r2/buckets?name_contains=${bucketName}`,
    )
    if (buckets.buckets.some((bucket) => bucket.name === bucketName)) {
      return `${bucketName} already exists`
    }
    await api("POST", `${account}/r2/buckets`, { name: bucketName })
    return `Created ${bucketName}`
  })
  if (!hasBucket) {
    return result
  }

  let assetsJwt = ""
  const hasAssets = await step("Upload web app", async () => {
    const session = await api<{ jwt: string; buckets?: string[][] }>(
      "POST",
      `${account}/workers/scripts/${scriptName}/assets-upload-session`,
      {
        manifest: Object.fromEntries(
          bundle.assets.map((asset) => [
            asset.path,
            { hash: asset.hash, size: asset.size },
          ]),
        ),
      },
    )
    const assetsByHash = new Map(bundle.assets.map((asset) => [asset.hash, asset]))
    assetsJwt = session.jwt
    // Cloudflare only asks for files it doesn't have yet, in buckets. The
    // last upload returns the token that attaches the assets to the worker.
    for (const bucket of session.buckets ?? []) {
      const form = new FormData()
      for (const hash of bucket) {
        const asset = assetsByHash.get(hash)!
        form.append(
          hash,
          new File([asset.base64], hash, { type: asset.contentType }),
        )
      }
      const uploaded = await createApi(session.jwt)<{ jwt?: string }>(
        "POST",
        `${account}/workers/assets/upload?base64=true`,
        form,
      )
      if (uploaded?.jwt) {
        assetsJwt = uploaded.jwt
      }
    }
    const uploadedCount = (session.buckets ?? []).flat().length
    return `${bundle.assets.length} files (${uploadedCount} uploaded)`
  })
  if (!hasAssets) {
    return result
  }

  const uploaded = await step("Upload worker", async () => {
    const form = new FormData()
    form.append(
      "metadata",
      JSON.stringify({
        main_module: bundle.mainModule,
        compatibility_date: bundle.compatibilityDate,
        compatibility_flags: bundle.compatibilityFlags,
        bindings: [
          {
            type: "durable_object_namespace",
            name: "SyncObject",
            class_name: "SyncObject",
          },
          { type: "r2_bucket", name: "MAIN_BUCKET", bucket_name: bucketName },
          { type: "plain_text", name: "LUVACHAT_VERSION", text: bundle.version },
        ],
        assets: { jwt: assetsJwt, config: bundle.assetsConfig },
        migrations: getPendingMigrations(bundle.migrations, migrationTag),
        observability: { enabled: true },
      }),
    )
    for (const module of bundle.modules) {
      const type =
        module.type === "esm" ? "application/javascript+module" : "text/plain"
      form.append(module.name, new File([module.content], module.name, { type }))
    }

    await api("PUT", `${account}/workers/scripts/${scriptName}`, form)
    return `Uploaded version ${bundle.version}`
  })
  if (!uploaded) {
    return result
  }

  await step("Enable workers.dev address", async () => {
    const { subdomain } = await api<{ subdomain: string }>(
      "GET",
      `${account}/workers/subdomain`,
    ).catch(() => {
      throw new Error(
        "This account has no workers.dev subdomain yet. Open Workers & Pages in the Cloudflare dashboard once to create it, then try again.",
      )
    })
    await api("POST", `${account}/workers/scripts/${scriptName}/subdomain`, {
      enabled: true,
      previews_enabled: false,
    })
    result.url = `https://${scriptName}.${subdomain}.workers.dev`
    return result.url
  })

  return result
}

// Sends the migrations after the deployed tag, as one step from that tag
function getPendingMigrations(
  migrations: WorkspaceBundle["migrations"],
  currentTag: string | null,
) {
  const start = currentTag
    ? migrations.findIndex((migration) => migration.tag === currentTag) + 1
    : 0
  const pending = migrations.slice(start)
  if (pending.length === 0) {
    return undefined
  }
  return {
    ...(currentTag ? { old_tag: currentTag } : {}),
    new_tag: pending.at(-1)!.tag,
    steps: pending.map(({ tag: _tag, ...step }) => step),
  }
}

function createApi(token: string) {
  return async function api<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body && !(body instanceof FormData)
          ? { "content-type": "application/json" }
          : {}),
      },
      body:
        body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    })
    const json = (await response.json().catch(() => null)) as {
      result?: T
      errors?: { code: number; message: string }[]
    } | null
    if (!response.ok) {
      const message = json?.errors?.map((error) => error.message).join(", ")
      throw new Error(`${method} ${path}: ${response.status} ${message ?? ""}`)
    }
    return json?.result as T
  }
}
