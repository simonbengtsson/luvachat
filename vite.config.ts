import { cloudflare } from "@cloudflare/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const config = defineConfig({
  define: {
    "import.meta.env.VITE_APP_BUILD_ID": JSON.stringify(
      new Date().toISOString(),
    ),
  },
  server: {
    // Lets the Expo web dev server (native/) call the API with cookies
    cors: { origin: "http://localhost:8081", credentials: true },
  },
  resolve: {
    // Mention in input failed without deduping
    dedupe: [
      "prosemirror-model",
      "prosemirror-state",
      "prosemirror-transform",
      "prosemirror-view",
      "prosemirror-commands",
      "prosemirror-keymap",
      "prosemirror-schema-list",
    ],
    tsconfigPaths: true,
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart({
      spa: {
        enabled: true,
      },
    }),
    viteReact(),
  ],
})

export default config
