# Luvachat best practices

- Verify changes with bun run check (never bun run build)
- This package is the Cloudflare worker (API, realtime sync, MCP). The old TanStack Start frontend is archived in tanstackstart.zip
- The Expo app lives in native/ (own package, see native/AGENTS.md). Verify it with bun run check in native/. It imports only types from the server (AppRpcClient in src/core/orpcFunctions.ts), never runtime code
- Don't normalize input unnecessarily such as ids with trim for example (only normalize user entered text)
- Avoid too many error checks. Prefer shorter code for and don't rethrow exceptions for exceptional cases (global error handling is enough for the rest)
