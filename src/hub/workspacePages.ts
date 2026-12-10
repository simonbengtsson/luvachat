import {
  escape,
  getAccessToken,
  type OAuthEnv,
  page,
  renderDiagnostics,
} from "./cloudflareOAuth"
import {
  isValidWorkspaceSlug,
  provisionWorkspace,
  type WorkspaceBundle,
} from "./provision"

// Pages after signing in with Cloudflare (/connect): the user's workspaces
// with Open and Update, and creating new ones. The native app opens
// /workspaces?client=native, which makes Open sign in to the app instead.
export type WorkspacePagesEnv = OAuthEnv & { ASSETS: Fetcher }

const API = "https://api.cloudflare.com/client/v4"
const CLIENT_COOKIE = "luvachat_client"
const NATIVE_REDIRECT = "luvachat://auth"

type Workspace = {
  accountId: string
  accountName: string
  name: string
  url: string | null
  version: string | null
}

export async function handleWorkspacePages(
  request: Request,
  env: WorkspacePagesEnv,
): Promise<Response | null> {
  const url = new URL(request.url)
  if (url.pathname === "/new") {
    return Response.redirect(`${url.origin}/workspaces`, 302)
  }
  if (url.pathname !== "/workspaces" && url.pathname !== "/diagnostics") {
    return null
  }

  // Remember native mode through the Cloudflare sign-in
  const client = url.searchParams.get("client")
  if (client) {
    return new Response(null, {
      status: 302,
      headers: {
        location: "/workspaces",
        "set-cookie": `${CLIENT_COOKIE}=${client === "native" ? "native" : ""}; Path=/; HttpOnly; Secure; SameSite=Lax`,
      },
    })
  }
  const isNative = request.headers
    .get("cookie")
    ?.includes(`${CLIENT_COOKIE}=native`)

  const token = await getAccessToken(request, env)
  if (!token) {
    return Response.redirect(`${url.origin}/connect`, 302)
  }

  if (url.pathname === "/diagnostics") {
    return page("Cloudflare access", await renderDiagnostics(token))
  }

  const readAsset = (path: string) =>
    env.ASSETS.fetch(new URL(`/workspace/${path}`, url.origin))

  if (request.method === "POST") {
    // Plain HTML form post (application/x-www-form-urlencoded)
    const form = new URLSearchParams(await request.text())
    const accountId = form.get("accountId")!
    const slug = (form.get("name") ?? "").trim().toLowerCase()
    if (!isValidWorkspaceSlug(slug)) {
      return workspacesPage(
        token,
        readAsset,
        isNative,
        "Use lowercase letters, numbers and dashes.",
      )
    }

    const result = await provisionWorkspace({
      token,
      accountId,
      slug,
      bundle: (await (
        await readAsset("bundle.json")
      ).json()) as WorkspaceBundle,
    })
    const steps = result.steps
      .map(
        (step) =>
          `<tr><td>${step.label}</td><td class="${step.ok ? "ok" : "fail"}">${step.ok ? "✓" : "✗"}</td><td>${escape(step.detail)}</td></tr>`,
      )
      .join("")
    return page(
      result.url ? "Workspace ready" : "Something went wrong",
      `<table>${steps}</table>
      ${
        result.url
          ? `<p>${openLink(result.url, isNative, "Open workspace")}</p>
             <p class="hint">A new workers.dev address can take a minute to start working. Members of your Cloudflare account sign in with Cloudflare.</p>
             <p><a href="/workspaces">Back to your workspaces</a></p>`
          : `<p><a href="/workspaces">Try again</a> (every step can be rerun)</p>`
      }`,
    )
  }

  return workspacesPage(token, readAsset, isNative)
}

async function workspacesPage(
  token: string,
  readAsset: (path: string) => Promise<Response>,
  isNative: boolean | undefined,
  error?: string,
) {
  const [accounts, { version: latestVersion }] = await Promise.all([
    cloudflare<{ id: string; name: string }[]>(token, "/accounts"),
    readAsset("version.json").then((response) => response.json()) as Promise<{
      version: string
    }>,
  ])
  const workspaces = (
    await Promise.all(accounts.map((account) => listWorkspaces(token, account)))
  ).flat()

  const rows = workspaces
    .map(
      (workspace) => `<tr>
        <td><strong>${escape(workspace.name)}</strong><br><small>${escape(workspace.accountName)}</small></td>
        <td><small>${escape(workspace.version ?? "")}</small></td>
        <td>
          ${workspace.url ? openLink(workspace.url, isNative, "Open") : ""}
          ${
            workspace.version !== latestVersion
              ? `<form method="post" style="display:inline">
                  <input type="hidden" name="accountId" value="${workspace.accountId}">
                  <input type="hidden" name="name" value="${escape(workspace.name.replace(/^luvachat-/, ""))}">
                  <button type="submit" style="margin:0 0 0 8px">Update</button>
                </form>`
              : ""
          }
        </td>
      </tr>`,
    )
    .join("")
  const options = accounts
    .map(
      (account) =>
        `<option value="${account.id}">${escape(account.name)}</option>`,
    )
    .join("")

  return page(
    "Your workspaces",
    `${
      workspaces.length
        ? `<table>${rows}</table>`
        : `<p class="hint">No workspaces yet in your Cloudflare accounts.</p>`
    }
    <h2>Create a workspace</h2>
    <form method="post">
      ${error ? `<p class="fail">${escape(error)}</p>` : ""}
      <label for="accountId">Cloudflare account</label>
      <select id="accountId" name="accountId">${options}</select>
      <label for="name">Workspace name</label>
      <input id="name" name="name" required placeholder="acme" pattern="[a-z0-9-]+" autocapitalize="none">
      <p class="hint">Creates the worker and R2 bucket <code>luvachat-&lt;name&gt;</code> in that account. Members of the account can sign in.</p>
      <button type="submit">Create workspace</button>
    </form>
    <p class="hint">Latest version ${escape(latestVersion)} · <a href="/diagnostics">Check access</a></p>`,
  )
}

// Luvachat workers in an account: named luvachat-* and carrying the
// LUVACHAT_VERSION marker the installer sets
async function listWorkspaces(
  token: string,
  account: { id: string; name: string },
): Promise<Workspace[]> {
  const base = `/accounts/${account.id}/workers`
  const [scripts, subdomain] = await Promise.all([
    cloudflare<{ id: string }[]>(token, `${base}/scripts`).catch(() => []),
    cloudflare<{ subdomain: string }>(token, `${base}/subdomain`)
      .then((result) => result.subdomain)
      .catch(() => null),
  ])

  const workspaces = await Promise.all(
    scripts
      .filter((script) => script.id.startsWith("luvachat-"))
      .map(async (script) => {
        const settings = await cloudflare<{
          bindings: { name: string; text?: string }[]
        }>(token, `${base}/scripts/${script.id}/settings`).catch(() => null)
        const marker = settings?.bindings.find(
          (binding) => binding.name === "LUVACHAT_VERSION",
        )
        if (!marker) {
          return null
        }
        return {
          accountId: account.id,
          accountName: account.name,
          name: script.id,
          url: subdomain
            ? `https://${script.id}.${subdomain}.workers.dev`
            : null,
          version: marker.text ?? null,
        }
      }),
  )
  return workspaces.filter((workspace) => workspace !== null)
}

// In native mode, opening a workspace signs in to the app through its
// /auth/native, which redirects back with a token and the workspace address
function openLink(
  workspaceUrl: string,
  isNative: boolean | undefined,
  label: string,
) {
  const href = isNative
    ? `${workspaceUrl}/auth/native?redirect_uri=${encodeURIComponent(NATIVE_REDIRECT)}`
    : workspaceUrl
  return `<a href="${escape(href)}">${isNative ? `${label} in the app` : label}</a>`
}

async function cloudflare<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    throw new Error(`GET ${path}: ${response.status}`)
  }
  return ((await response.json()) as { result: T }).result
}
