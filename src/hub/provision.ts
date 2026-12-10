// Creates (or updates) a Luvachat workspace on a user's Cloudflare account
// with their OAuth token: an R2 bucket, the web app as static assets, a
// Cloudflare Access app that only lets members of the account in, the
// workspace worker with its SyncObject Durable Object, and a workers.dev
// address. /sync and /files skip Access since the worker checks those
// itself. Every step can be rerun, so a failed attempt can simply be
// retried. The address is enabled last, so the workspace is never reachable
// without Access.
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

// In order, so the page can list them before they run
export const PROVISION_STEPS = [
  "Check name",
  "Create R2 bucket",
  "Upload web app",
  "Find workers.dev address",
  "Set up Cloudflare Access",
  "Upload worker",
  "Enable workers.dev address",
  "Wait for the workspace to start",
] as const

export type ProvisionStep = {
  label: (typeof PROVISION_STEPS)[number]
  status: "running" | "done" | "failed"
  detail?: string
}

// A failure the user can fix, shown on the page. Other errors only show a
// generic message (the real one goes to the worker logs).
export class ProvisionError extends Error {}

export function isValidWorkspaceSlug(slug: string) {
  return /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/.test(slug)
}

export async function provisionWorkspace(options: {
  token: string
  accountId: string
  slug: string
  bundle: WorkspaceBundle
  onStep: (step: ProvisionStep) => void
}): Promise<string | null> {
  const { token, accountId, slug, bundle, onStep } = options
  const scriptName = `luvachat-${slug}`
  const bucketName = `luvachat-${slug}`
  const account = `/accounts/${accountId}`
  const api = createApi(token)
  let workspaceUrl: string | null = null

  const step = async (
    label: ProvisionStep["label"],
    run: () => Promise<string>,
  ) => {
    onStep({ label, status: "running" })
    try {
      onStep({ label, status: "done", detail: await run() })
      return true
    } catch (error) {
      console.error(`Provisioning step failed: ${label}`, error)
      onStep({
        label,
        status: "failed",
        detail:
          error instanceof ProvisionError
            ? error.message
            : "Something went wrong. Try again, every step can be rerun.",
      })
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
      throw new ProvisionError(
        `${scriptName} already exists and isn't a Luvachat workspace. Pick another name.`,
      )
    }
    migrationTag = existing.migration_tag ?? null
    return `Updating existing workspace ${scriptName}`
  })
  if (!canInstall) {
    return null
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
    return null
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
    return null
  }

  let hostname = ""
  const hasHostname = await step("Find workers.dev address", async () => {
    const { subdomain } = await api<{ subdomain: string }>(
      "GET",
      `${account}/workers/subdomain`,
    ).catch(() => {
      throw new ProvisionError(
        "This account has no workers.dev subdomain yet. Open Workers & Pages in the Cloudflare dashboard once to create it, then try again.",
      )
    })
    hostname = `${scriptName}.${subdomain}.workers.dev`
    return hostname
  })
  if (!hasHostname) {
    return null
  }

  let access: { aud: string; jwksUrl: string } | null = null
  const hasAccess = await step("Set up Cloudflare Access", async () => {
    access = await setUpAccess(api, accountId, hostname)
    return `Members of this Cloudflare account can sign in (${access.jwksUrl.split("/")[2]})`
  })
  if (!hasAccess) {
    return null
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
          { type: "plain_text", name: "CF_ACCESS_AUD", text: access!.aud },
          {
            type: "plain_text",
            name: "CF_ACCESS_JWKS_URL",
            text: access!.jwksUrl,
          },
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
    return null
  }

  const isEnabled = await step("Enable workers.dev address", async () => {
    await api("POST", `${account}/workers/scripts/${scriptName}/subdomain`, {
      enabled: true,
      previews_enabled: false,
    })
    workspaceUrl = `https://${hostname}`
    return workspaceUrl
  })
  if (!isEnabled) {
    return null
  }

  // A new address and Access app take a while to reach Cloudflare's edge
  // (until then it answers with an error page, e.g. 1043 "Cannot find Access
  // application"). It's ready once Access redirects to its sign-in page.
  // Polls are capped to stay within the subrequest limit.
  await step("Wait for the workspace to start", async () => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const response = await fetch(workspaceUrl!, { redirect: "manual" }).catch(
        () => null,
      )
      const location = response?.headers.get("location") ?? ""
      if (response?.status === 302 && location.includes(".cloudflareaccess.com/")) {
        return "Ready"
      }
      await new Promise((resolve) => setTimeout(resolve, 4000))
    }
    return "Still starting. It can take a few more minutes before it opens."
  })

  return workspaceUrl
}

type Api = ReturnType<typeof createApi>

// Makes sure the account has a Zero Trust organization and the Cloudflare
// identity provider, then creates (or reuses) an Access app for the workspace
// that only allows members of this account. Returns what the worker needs to
// verify Access JWTs.
async function setUpAccess(api: Api, accountId: string, hostname: string) {
  const account = `/accounts/${accountId}`

  const organization = await api<{ auth_domain?: string } | null>(
    "GET",
    `${account}/access/organizations`,
  ).catch(() => null)
  const authDomain =
    organization?.auth_domain ??
    (
      await api<{ auth_domain: string }>(
        "POST",
        `${account}/access/organizations`,
        {
          name: "Luvachat",
          auth_domain: `luvachat-${crypto.randomUUID().slice(0, 8)}.cloudflareaccess.com`,
        },
      ).catch((error) => {
        console.error("Creating the Zero Trust organization failed", error)
        throw new ProvisionError(
          "This account has no Zero Trust organization and creating one failed. Open Zero Trust in the Cloudflare dashboard once to set it up, then try again.",
        )
      })
    ).auth_domain

  // Cloudflare as identity provider is required for the account member rule.
  // New Zero Trust organizations get it automatically.
  const identityProviders = await api<{ id: string; type: string }[]>(
    "GET",
    `${account}/access/identity_providers`,
  )
  const cloudflareProvider =
    identityProviders.find((provider) => provider.type === "cloudflare") ??
    (await api<{ id: string }>("POST", `${account}/access/identity_providers`, {
      name: "Cloudflare",
      type: "cloudflare",
      config: { restrict_to_account_members: true },
    }))

  // The native app's bearer token requests can't pass Access, so /sync and
  // /files are public and the worker checks the session itself (the bearer
  // token or the Access cookie)
  const settings = {
    type: "self_hosted",
    name: hostname.split(".")[0],
    domain: hostname,
    destinations: [
      {
        type: "public",
        uri: hostname,
        overrides: ["/sync", "/sync/*", "/files/*"].map((path_pattern) => ({
          behavior: "public",
          path_pattern,
        })),
      },
    ],
    session_duration: "720h",
    allowed_idps: [cloudflareProvider.id],
    auto_redirect_to_identity: true,
    app_launcher_visible: false,
  }
  type App = {
    id: string
    domain: string
    aud: string
    destinations?: { overrides?: unknown[] }[]
    policies: { id: string }[]
  }
  const apps = await api<App[]>("GET", `${account}/access/apps`)
  const existing = apps.find((app) => app.domain === hostname)
  // Workspaces created before the public paths get them on update
  if (existing && !existing.destinations?.some((d) => d.overrides?.length)) {
    await api("PUT", `${account}/access/apps/${existing.id}`, {
      ...settings,
      policies: existing.policies.map((policy) => policy.id),
    })
  }
  const app =
    existing ??
    (await api<{ aud: string }>("POST", `${account}/access/apps`, {
      ...settings,
      policies: [
        {
          name: "Members of this Cloudflare account",
          decision: "allow",
          include: [{ cloudflare_account_member: { account_id: accountId } }],
        },
      ],
    }))

  return {
    aud: app.aud,
    jwksUrl: `https://${authDomain}/cdn-cgi/access/certs`,
  }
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
