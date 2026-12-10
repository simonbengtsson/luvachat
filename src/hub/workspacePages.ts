import {
  escape,
  getAccessToken,
  type OAuthEnv,
  page,
} from "./cloudflareOAuth"
import {
  isValidWorkspaceSlug,
  PROVISION_STEPS,
  provisionWorkspace,
  type WorkspaceBundle,
} from "./provision"

// Pages after signing in with Cloudflare (/connect): the user's workspaces
// with Open and Update, and creating new ones. Creating and updating go
// through POST /api/workspaces, which streams each step as a line of JSON so
// the page can show progress. The native app opens
// /workspaces?client=native, which makes Open sign in to the app instead.
export type WorkspacePagesEnv = OAuthEnv & { ASSETS: Fetcher }

const API = "https://api.cloudflare.com/client/v4"
const CLIENT_COOKIE = "luvachat_client"
const NATIVE_REDIRECT = "luvachat://auth"
// Matches isValidWorkspaceSlug
const NAME_RULE =
  "Use up to 40 lowercase letters, numbers and dashes, starting and ending with a letter or number."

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
  if (url.pathname !== "/workspaces" && url.pathname !== "/api/workspaces") {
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
    return url.pathname === "/api/workspaces"
      ? Response.json({ error: "Signed out" }, { status: 401 })
      : signInPage()
  }

  const readAsset = (path: string) =>
    env.ASSETS.fetch(new URL(`/workspace/${path}`, url.origin))

  if (url.pathname === "/api/workspaces" && request.method === "POST") {
    const { accountId, name } = (await request.json()) as {
      accountId: string
      name: string
    }
    const slug = name.trim().toLowerCase()
    if (!isValidWorkspaceSlug(slug)) {
      return Response.json({ error: NAME_RULE }, { status: 400 })
    }
    const bundle = (await (
      await readAsset("bundle.json")
    ).json()) as WorkspaceBundle

    const { readable, writable } = new TransformStream()
    const writer = writable.getWriter()
    const encoder = new TextEncoder()
    const send = (event: object) =>
      writer.write(encoder.encode(`${JSON.stringify(event)}\n`))
    void (async () => {
      const workspaceUrl = await provisionWorkspace({
        token,
        accountId,
        slug,
        bundle,
        onStep: (step) => send({ type: "step", ...step }),
      })
      await send({
        type: "done",
        url: workspaceUrl && openHref(workspaceUrl, isNative),
        label: isNative ? "Open workspace in the app" : "Open workspace",
      })
      await writer.close()
    })()
    return new Response(readable, {
      headers: { "content-type": "application/x-ndjson" },
    })
  }

  return workspacesPage(token, readAsset, isNative)
}

async function workspacesPage(
  token: string,
  readAsset: (path: string) => Promise<Response>,
  isNative: boolean | undefined,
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
    .map((workspace) => {
      const slug = workspace.name.replace(/^luvachat-/, "")
      const hasUpdate = workspace.version !== latestVersion
      // The address opens the workspace, like Open
      const details = [
        workspace.url &&
          `<a href="${escape(openHref(workspace.url, isNative))}">${escape(new URL(workspace.url).host)}</a>`,
        escape(workspace.accountName),
      ]
        .filter(Boolean)
        .join(" · ")
      return `<li>
        <div class="info">
          <strong>${escape(slug)}</strong>${
            hasUpdate
              ? ` <span class="badge" title="${escape(`${formatVersion(workspace.version ?? "unknown")} → ${formatVersion(latestVersion)}`)}">Update available</span>`
              : ""
          }
          <small>${details}</small>
        </div>
        <div class="actions">
          ${
            hasUpdate
              ? `<form data-install data-title="Updating ${escape(slug)}">
                  <input type="hidden" name="accountId" value="${workspace.accountId}">
                  <input type="hidden" name="name" value="${escape(slug)}">
                  <button type="submit" class="btn btn-sm btn-ghost">Update</button>
                </form>`
              : ""
          }
          ${workspace.url ? openLink(workspace.url, isNative, "Open", "btn btn-sm") : ""}
        </div>
      </li>`
    })
    .join("")
  const options = accounts
    .map(
      (account) =>
        `<option value="${account.id}">${escape(account.name)}</option>`,
    )
    .join("")

  return page(
    "Your workspaces",
    `<div id="main">${
      workspaces.length
        ? `<ul class="card list">${rows}</ul>`
        : `<div class="card list"><p class="hint">No workspaces yet in your Cloudflare accounts.</p></div>`
    }
    <form data-install data-title="Creating {name}" class="card">
      <h2>Create a workspace</h2>
      <label for="accountId">Cloudflare account</label>
      <select id="accountId" name="accountId">${options}</select>
      <label for="name">Workspace name</label>
      <input id="name" name="name" required placeholder="acme" maxlength="40" pattern="[a-z0-9]([a-z0-9\\-]*[a-z0-9])?" title="${NAME_RULE}" autocapitalize="none">
      <p class="hint">Lowercase letters, numbers and dashes. Used in the workspace's web address and in its resource names in Cloudflare.</p>
      <button type="submit" class="btn btn-primary">Create workspace</button>
    </form>
    </div>
    <section id="progress" class="card" hidden>
      <h2></h2>
      <ol class="steps"></ol>
      <div id="result" hidden>
        <p class="hint"></p>
        <div class="buttons"></div>
      </div>
    </section>
    <script>${installScript}</script>`,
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

// Explains why we need Cloudflare and what the sign-in allows before
// sending the user to Cloudflare's consent page (/connect)
function signInPage() {
  const permissions = [
    ["Create and update Workers", "Runs your workspace's server and web app."],
    ["Create R2 buckets", "Stores files people share in the workspace."],
    [
      "Set up Cloudflare Access",
      "Only members of your Cloudflare account can sign in to the workspace.",
    ],
    ["Read your account details", "Lists your accounts and workspaces here."],
  ]
  return page(
    "Sign in with Cloudflare",
    `<section class="card">
      <h2>Luvachat runs on your own Cloudflare account</h2>
      <p class="hint">Sign in with Cloudflare to create a workspace or update one you already have. Everything runs in your account, and your messages and files stay there.</p>
      <p class="perms-title">Luvachat will be able to</p>
      <ul class="steps perms">${permissions
        .map(
          ([label, reason]) =>
            `<li><span>✓</span><div><div>${label}</div><small>${reason}</small></div></li>`,
        )
        .join("")}</ul>
      <div class="buttons"><a class="btn btn-primary" href="/connect">Sign in with Cloudflare</a></div>
      <p class="hint">Cloudflare asks you to approve this. Luvachat doesn't store your sign-in on its servers: it's kept in your browser for an hour.</p>
    </section>`,
  )
}

// Versions are the git commit of the bundle, with "-dirty.<content hash>"
// for builds with uncommitted changes (see build-workspace-bundle.ts). The
// full string is only for comparing.
function formatVersion(version: string) {
  const [commit, dirty] = version.split("-dirty.")
  return `Version ${commit}${dirty ? " (local build)" : ""}`
}

// In native mode, opening a workspace signs in to the app through its
// /auth/native, which redirects back with a token and the workspace address
function openHref(workspaceUrl: string, isNative: boolean | undefined) {
  return isNative
    ? `${workspaceUrl}/auth/native?redirect_uri=${encodeURIComponent(NATIVE_REDIRECT)}`
    : workspaceUrl
}

function openLink(
  workspaceUrl: string,
  isNative: boolean | undefined,
  label: string,
  className: string,
) {
  return `<a class="${className}" href="${escape(openHref(workspaceUrl, isNative))}">${isNative ? `${label} in the app` : label}</a>`
}

// Runs the install forms through /api/workspaces and shows each step as it
// streams in: pending, running (spinner), done or failed
const installScript = `
const STEPS = ${JSON.stringify(PROVISION_STEPS)}
const main = document.getElementById("main")
const progress = document.getElementById("progress")
const list = progress.querySelector(".steps")
const result = document.getElementById("result")
let isRunning = false

window.addEventListener("beforeunload", (event) => {
  if (isRunning) event.preventDefault()
})
for (const form of document.querySelectorAll("form[data-install]")) {
  form.addEventListener("submit", (event) => {
    event.preventDefault()
    install(form)
  })
}

function setStep(item, status, detail) {
  item.className = status
  item.querySelector("span").textContent =
    status === "done" ? "✓" : status === "failed" ? "✕" : ""
  item.querySelector("small").textContent = detail || ""
}

function button(label, className, onClick) {
  const element = document.createElement(onClick ? "button" : "a")
  element.className = className
  element.textContent = label
  if (onClick) element.onclick = onClick
  return element
}

async function install(form) {
  const data = Object.fromEntries(new FormData(form))
  main.hidden = true
  progress.hidden = false
  result.hidden = true
  progress.querySelector("h2").textContent =
    form.dataset.title.replace("{name}", data.name.trim().toLowerCase()) + "…"
  list.replaceChildren(
    ...STEPS.map((label) => {
      const item = document.createElement("li")
      item.innerHTML = "<span></span><div><div></div><small></small></div>"
      item.querySelector("div div").textContent = label
      setStep(item, "pending")
      return item
    }),
  )

  isRunning = true
  let done = null
  try {
    const response = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    })
    if (response.status === 401) {
      isRunning = false
      location.href = "/connect"
      return
    }
    if (!response.ok) throw new Error(String(response.status))
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ""
    for (;;) {
      const { value, done: isEnd } = await reader.read()
      if (isEnd) break
      buffer += value
      const lines = buffer.split("\\n")
      buffer = lines.pop()
      for (const line of lines.filter(Boolean)) {
        const event = JSON.parse(line)
        if (event.type === "step") {
          setStep(list.children[STEPS.indexOf(event.label)], event.status, event.detail)
        } else {
          done = event
        }
      }
    }
  } catch (error) {
    console.error(error)
  }
  isRunning = false

  // Steps that never finished, e.g. when the connection dropped
  for (const item of list.querySelectorAll(".running")) {
    setStep(item, "failed", "Something went wrong. Try again, every step can be rerun.")
  }
  const isReady = Boolean(done && done.url)
  progress.querySelector("h2").textContent = isReady
    ? "Workspace ready"
    : "Something went wrong"
  result.querySelector(".hint").textContent = isReady
    ? "Members of your Cloudflare account sign in with Cloudflare."
    : "Fix the failed step if it says how, then try again. Every step can be rerun."
  const back = button("Back to your workspaces", "btn")
  back.href = "/workspaces"
  if (isReady) {
    const open = button(done.label, "btn btn-primary")
    open.href = done.url
    result.querySelector(".buttons").replaceChildren(open, back)
  } else {
    result
      .querySelector(".buttons")
      .replaceChildren(button("Try again", "btn btn-primary", () => install(form)), back)
  }
  result.hidden = false
}
`

async function cloudflare<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    throw new Error(`GET ${path}: ${response.status}`)
  }
  return ((await response.json()) as { result: T }).result
}
