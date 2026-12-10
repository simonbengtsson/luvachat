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

// Pages for creating a workspace after signing in with Cloudflare (/connect)
export type WorkspacePagesEnv = OAuthEnv & { ASSETS: Fetcher }

export async function handleWorkspacePages(
  request: Request,
  env: WorkspacePagesEnv,
): Promise<Response | null> {
  const url = new URL(request.url)
  if (url.pathname !== "/new" && url.pathname !== "/diagnostics") {
    return null
  }

  const token = await getAccessToken(request, env)
  if (!token) {
    return Response.redirect(`${url.origin}/connect`, 302)
  }

  if (url.pathname === "/diagnostics") {
    return page("Cloudflare access", await renderDiagnostics(token))
  }

  if (request.method === "POST") {
    // Plain HTML form post (application/x-www-form-urlencoded)
    const form = new URLSearchParams(await request.text())
    const accountId = form.get("accountId")!
    const slug = (form.get("name") ?? "").trim().toLowerCase()
    if (!isValidWorkspaceSlug(slug)) {
      return newWorkspacePage(token, "Use lowercase letters, numbers and dashes.")
    }

    const result = await provisionWorkspace({
      token,
      accountId,
      slug,
      bundle: (await (
        await env.ASSETS.fetch(new URL("/workspace/bundle.json", url.origin))
      ).json()) as WorkspaceBundle,
    })
    const steps = result.steps
      .map(
        (step) =>
          `<tr><td>${step.label}</td><td class="${step.ok ? "ok" : "fail"}">${step.ok ? "✓" : "✗"}</td><td>${escape(step.detail)}</td></tr>`,
      )
      .join("")
    return page(
      result.url ? "Workspace created" : "Something went wrong",
      `<table>${steps}</table>
      ${
        result.url
          ? `<p>Your workspace: <a href="${result.url}">${result.url}</a></p>
             <p class="hint">A new workers.dev address can take a minute to start working. The workspace runs in demo mode until Cloudflare Access is set up.</p>`
          : `<p><a href="/new">Try again</a> (every step can be rerun)</p>`
      }`,
    )
  }

  return newWorkspacePage(token)
}

async function newWorkspacePage(token: string, error?: string) {
  const response = await fetch("https://api.cloudflare.com/client/v4/accounts", {
    headers: { authorization: `Bearer ${token}` },
  })
  const { result: accounts } = (await response.json()) as {
    result: { id: string; name: string }[]
  }
  const options = accounts
    .map(
      (account) =>
        `<option value="${account.id}">${escape(account.name)}</option>`,
    )
    .join("")

  return page(
    "Create a workspace",
    `<form method="post">
      ${error ? `<p class="fail">${escape(error)}</p>` : ""}
      <label for="accountId">Cloudflare account</label>
      <select id="accountId" name="accountId">${options}</select>
      <label for="name">Workspace name</label>
      <input id="name" name="name" required placeholder="acme" pattern="[a-z0-9-]+" autocapitalize="none">
      <p class="hint">Creates the worker and R2 bucket <code>luvachat-&lt;name&gt;</code> in that account.</p>
      <button type="submit">Create workspace</button>
    </form>
    <p class="hint"><a href="/diagnostics">Check access</a></p>`,
  )
}
