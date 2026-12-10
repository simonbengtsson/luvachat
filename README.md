# Luvachat

<a target="_blank" href="https://luvabase.com/apps/luvachat/install"><img src="https://luvabase.com/deploy.svg" alt="Deploy to Luvabase"/></a>
<a target="_blank" href="https://deploy.workers.cloudflare.com/?url=https://github.com/simonbengtsson/luvachat"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare"/></a>

🌎 Team messaging with channels, DMs, threads, and search.<br>
💬 Rich text messages, emoji reactions, file attachments, and push notifications.<br>
❤️ Open source and self-hostable on Luvabase and Cloudflare.<br>

![Screenshot](./screenshot.png)

## What is Luvachat?

Luvachat is your self-hostable team chat app. Think Slack, but smaller and built for teams that want workspace messaging they can run themselves. It includes channels, direct conversations, threaded replies, activity, message search, rich text, and attachments.

## Getting started

The easiest way to run Luvachat on your own Cloudflare account is [luvachat.app](https://luvachat.app/workspaces): sign in with Cloudflare, pick a name and your workspace is ready in a minute. It creates the worker, an R2 bucket for attachments and a Cloudflare Access app that lets the members of your Cloudflare account sign in. Come back to the same page to open your workspaces or update them to the latest version.

You can also [install it on Luvabase](https://luvabase.com/apps/luvachat/install), where authentication and workspace members are managed for you.

Your workspace works in the browser at its worker URL, and in the Luvachat app for iOS and Android with "Set up with Cloudflare" or by entering that URL.

### Deploy it yourself

To customize Luvachat, [deploy it from GitHub](https://deploy.workers.cloudflare.com/?url=https://github.com/simonbengtsson/luvachat) or run `bun run deploy:cf`. Without Cloudflare Access it runs in a demo mode with sample members.

To restrict access, go to the worker in the Cloudflare dashboard -> domains -> click Public and change to Restricted. This shows the AUD and JWKS URL to add as worker variables:

- `CF_ACCESS_AUD`: The Cloudflare Access application audience tag
- `CF_ACCESS_JWKS_URL`: The Cloudflare Access JWKS URL

Cloudflare Access decides who can use the app: everyone allowed by the Access policy becomes a member when they first sign in, and is asked for a name if Access doesn't provide one. By default the policy only allows the currently logged in Cloudflare user. Click Manage policy to change it, for example with the "Cloudflare Account Member" selector (requires the Cloudflare identity provider) to give everyone on your Cloudflare account access.

## Stack

Luvachat is an Expo app (iOS, Android and web) with a real-time sync and persistence layer on Cloudflare Durable Objects.

- Server: Cloudflare Durable Objects, Worker, R2, ORPC, Drizzle
- App: Expo, React Native, Expo Router, TanStack Query, NativeWind
- Rich text editing with [react-native-enriched-html](https://github.com/software-mansion/react-native-enriched-html)

## Development

Run it locally in demo mode with the worker and the Expo app (iOS, Android and web) in two terminals:

```bash
bun install
bun run dev
```

```bash
bun run web # or bun run ios / bun run android
```

`src/hub` is the worker behind luvachat.app: the landing page, workspace setup with Cloudflare OAuth and the push notification relay. `bun run deploy:hub` builds the workspace bundle it installs (`scripts/build-workspace-bundle.ts`) and deploys it.

## Contributions

Very much welcome! The goal is to keep Luvachat focused and easy to self-host, but below are some examples of what would be in scope:

- Better unread and notification controls
- More powerful search filters
- Message editing and deletion
- Workspace administration screens
- Improved thread and conversation summaries
