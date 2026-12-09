import { cloudflare } from "@cloudflare/vite-plugin"
import { defineConfig } from "vite"

// Runs the worker (API, realtime sync, MCP) in development. The app is the
// Expo project in native/.
export default defineConfig({
  server: {
    // Lets the Expo web dev server (native/) call the API with cookies
    cors: { origin: "http://localhost:8081", credentials: true },
  },
  plugins: [cloudflare()],
})
