// Builds the workspace (worker + Expo web app) into one file,
// src/hub/public/workspace/bundle.json, which the hub uploads when it creates
// or updates a workspace on someone's Cloudflare account. A single file keeps
// the hub to one read. Runs before `bun run deploy:hub`.
import { execSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { extname, join, relative } from "node:path"

const root = join(__dirname, "..")
const buildDir = join(root, "node_modules/.cache/workspace-build")
const webDir = join(root, "web-dist")
const outDir = join(root, "src/hub/public/workspace")
const run = (command: string) =>
  execSync(command, { cwd: root, encoding: "utf8" }).trim()

const contentTypes: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  map: "application/json",
  txt: "text/plain; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
}

run("bun run build:web")
run(`bunx vite build --outDir ${buildDir} --emptyOutDir`)

const workerDir = join(buildDir, "luvachat")
const config = JSON.parse(
  await readFile(join(workerDir, "wrangler.json"), "utf8"),
)

// Only the modules: the build output also holds .dev.vars (local secrets)
const sqlFiles = (await readdir(join(workerDir, "assets"))).filter((file) =>
  file.endsWith(".sql"),
)
const modules = await Promise.all(
  [
    { name: config.main as string, type: "esm" },
    ...sqlFiles.map((file) => ({ name: `assets/${file}`, type: "text" })),
  ].map(async (module) => ({
    ...module,
    content: await readFile(join(workerDir, module.name), "utf8"),
  })),
)

// Static assets as Cloudflare's upload API wants them: base64 content and a
// 32 character hash per file (same scheme as Wrangler, with SHA-256)
const assets = await Promise.all(
  (await listFiles(webDir)).map(async (file) => {
    const content = await readFile(file)
    const base64 = content.toString("base64")
    const extension = extname(file).slice(1)
    return {
      path: `/${relative(webDir, file)}`,
      hash: createHash("sha256")
        .update(base64 + extension)
        .digest("hex")
        .slice(0, 32),
      size: content.length,
      contentType: contentTypes[extension] ?? "application/octet-stream",
      base64,
    }
  }),
)

// Uncommitted builds get a content hash, so every change shows up as a new
// version (and an Update button on luvachat.app)
const commit = run("git rev-parse --short HEAD")
const contentHash = createHash("sha256")
  .update(JSON.stringify([modules, assets.map((asset) => asset.hash)]))
  .digest("hex")
  .slice(0, 6)
const version = run("git status --porcelain")
  ? `${commit}-dirty.${contentHash}`
  : commit
const { directory: _directory, ...assetsConfig } = config.assets

await rm(outDir, { recursive: true, force: true })
await mkdir(outDir, { recursive: true })
await writeFile(
  join(outDir, "bundle.json"),
  JSON.stringify({
    version,
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags,
    mainModule: config.main,
    modules,
    // Durable Object migrations in order, e.g. [{ tag, new_sqlite_classes }]
    migrations: config.migrations,
    // e.g. { not_found_handling, run_worker_first }
    assetsConfig,
    assets,
  }),
)

// Small file for pages that only need the version
await writeFile(join(outDir, "version.json"), JSON.stringify({ version }))

console.log(
  `Workspace bundle ${version}: ${modules.length} modules, ${assets.length} assets`,
)

// Files in a directory tree, skipping dotfiles like .DS_Store
async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(
    entries
      .filter((entry) => !entry.name.startsWith("."))
      .map((entry) => {
        const path = join(directory, entry.name)
        return entry.isDirectory() ? listFiles(path) : [path]
      }),
  )
  return files.flat()
}
