// The worker (src/server.tsx, src/core) and the Expo app share this project.
// The worker uses Vite's import.meta.env; Cloudflare's types come from
// worker-configuration.d.ts. The app imports only types from the worker.
/// <reference types="vite/client" />
