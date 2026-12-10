import { cloudflare } from "@cloudflare/vite-plugin"
import { defineConfig } from "vite"

// Runs the worker (API, realtime sync, MCP) in development, while the app runs
// in the Expo dev server. Builds serve the Expo web export (web-dist, from
// `bun run build:web`) as the worker's static assets.
export default defineConfig(({ command }) => ({
  publicDir: command === "build" ? "web-dist" : false,
  server: {
    // Lets the Expo web dev server call the API with cookies (any port, since
    // Expo moves off 8081 when it's taken)
    cors: { origin: /^http:\/\/localhost:\d+$/, credentials: true },
  },
  plugins: [cloudflare()],
}))
