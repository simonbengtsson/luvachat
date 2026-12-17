# Luvachat

<a target="_blank" href="https://luvaflare.flown.io"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare"/></a>

🌎 Team messaging with channels, DMs, threads, and search.<br>
💬 Rich text messages, emoji reactions, file attachments, and push notifications.<br>
❤️ Open source and self-hostable on Cloudflare.<br>

![Screenshot](./screenshot.png)

## What is Luvachat?

Luvachat is your self-hostable team chat app. Think Slack, but smaller and built for teams that want workspace messaging they can run themselves. It includes channels, direct conversations, threaded replies, activity, message search, rich text, and attachments.

## Getting started

Run Luvachat on your own Cloudflare account with [Luvaflare](https://luvaflare.flown.io): sign in with Cloudflare, pick a name and your workspace is ready in a minute. It creates the worker, an R2 bucket for attachments and a Cloudflare Access app for signing in. Come back to the same page to open your workspaces or update them to the latest version.

Your workspace works in the browser at its worker URL, and in the Luvachat app for iOS and Android.

People sign in with a code sent to their email, and you choose who can on Luvaflare's Members page (also linked from "Manage Members" in the app).

AI agents can list conversations and send messages through the MCP server at `https://<your workspace>/mcp`. Agents sign in with OAuth through Cloudflare Access: Claude, ChatGPT and agents that sign in through localhost (such as Claude Code) can connect.

### Running your own changes

Fork Luvachat, make your changes and build it with Luvaflare's bundle script (clone [Luvaflare](https://github.com/simonbengtsson/luvaflare) next to your fork):

```bash
cd luvaflare
LUVACHAT_DIR=../your-fork bun run bundle --out luvachat.tar.gz luvachat
```

Upload the file with "Install a custom build" when creating a workspace, or "Upload new build" on My apps for an existing one. Members, attachments and everything else keep working through Luvaflare, and updates never replace your build. The web app gets your changes right away. The iOS and Android app only has the official features unless you also publish your own app.

## Stack

Luvachat is an Expo app (iOS, Android and web) with a real-time sync and persistence layer on Cloudflare Durable Objects.

- Server: Cloudflare Durable Objects, Worker, R2, ORPC, Drizzle
- App: Expo, React Native, Expo Router, TanStack Query, NativeWind
- Rich text editing with [react-native-enriched-html](https://github.com/software-mansion/react-native-enriched-html)

## Development

Run it locally in demo mode. `bun run dev` starts the worker (port 3000) and the Expo dev server (web on port 8081) together:

```bash
bun install
bun run dev
```

Build and install the iOS or Android development build once with `bun run ios` / `bun run android`. It then connects to the running dev server. Run a single part with `bun run dev:worker` or `bun run start`.

Workspace setup with Cloudflare OAuth and the push notification relay live in [Luvaflare](https://luvaflare.flown.io), the hub shared with the other Luva apps. `bun run deploy` here builds the workspace and publishes it to Luvaflare, without deploying Luvaflare itself, so installs can update to it (Luvaflare is expected in `../luvaflare`, or set `LUVAFLARE_DIR`).

## Contributions

Very much welcome! The goal is to keep Luvachat focused and easy to self-host, but below are some examples of what would be in scope:

- Better unread and notification controls
- More powerful search filters
- Message editing and deletion
- Workspace administration screens
- Improved thread and conversation summaries

## License

MIT
