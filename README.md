# Luvachat

<a target="_blank" href="https://luvaflare.flown.io"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare"/></a>

🌎 Team messaging with channels, DMs, threads, and search.<br>
💬 Rich text messages, emoji reactions, file attachments, and push notifications.<br>
❤️ Open source and self-hostable on Cloudflare.<br>

![Screenshot](./screenshot.png)

## What is Luvachat?

Luvachat is your self-hostable team chat app. Think Slack, but smaller and built for teams that want workspace messaging they can run themselves. It includes channels, direct conversations, threaded replies, activity, message search, rich text, and attachments.

## Getting started

The easiest way to run Luvachat on your own Cloudflare account is [Luvaflare](https://luvaflare.flown.io): sign in with Cloudflare, pick a name and your workspace is ready in a minute. It creates the worker, an R2 bucket for attachments and a Cloudflare Access app that lets the members of your Cloudflare account sign in. Come back to the same page to open your workspaces or update them to the latest version.

Your workspace works in the browser at its worker URL, and in the Luvachat app for iOS and Android with "Set up with Cloudflare" or by entering that URL.

### Deploy it yourself

To customize Luvachat, [deploy it from GitHub](https://deploy.workers.cloudflare.com/?url=https://github.com/simonbengtsson/luvachat) or run `bun run deploy:cf`. Without Cloudflare Access it runs in a demo mode with sample members.

To restrict access, go to the worker in the Cloudflare dashboard -> domains -> click Public and change to Restricted. This shows the AUD and JWKS URL to add as worker variables:

- `CF_ACCESS_AUD`: The Cloudflare Access application audience tag
- `CF_ACCESS_JWKS_URL`: The Cloudflare Access JWKS URL

Attachments are stored in an R2 bucket bound to the worker as `MAIN_BUCKET`. The bucket is optional: remove the `r2_buckets` binding from `wrangler.jsonc` to run without one, and the app tells people that attachments aren't turned on when they try to add a file. Luvaflare also installs without a bucket when R2 isn't turned on for the account yet, and offers "Set up attachments" on My apps for when it is.

Cloudflare Access decides who can use the app: everyone allowed by the Access policy becomes a member when they first sign in, and is asked for a name if Access doesn't provide one. By default the policy only allows the currently logged in Cloudflare user. Click Manage policy to change it, for example with the "Cloudflare Account Member" selector (requires the Cloudflare identity provider) to give everyone on your Cloudflare account access.

### Push notifications

By default the worker sends iOS push notifications through the Luvaflare relay, which signs them for the published Luvachat app. To build and publish your own version of the app, change `ios.bundleIdentifier` and `ios.appleTeamId` in `app.json`, and create an APNs key in the Apple Developer portal (Certificates, Identifiers & Profiles -> Keys -> Apple Push Notifications service). Then add these secrets to the worker, which will then send to APNs directly instead of through the relay:

- `APNS_KEY_ID`: The key ID
- `APNS_TEAM_ID`: Your Apple Developer team ID
- `APNS_PRIVATE_KEY`: The contents of the downloaded .p8 file
- `APNS_TOPIC`: Your bundle identifier (defaults to `com.luvabase.luvachat`)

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

Workspace setup with Cloudflare OAuth and the push notification relay live in [Luvaflare](https://luvaflare.flown.io), the hub shared with the other Luva apps. Its `bun run deploy` builds the workspace bundle from this repo and deploys it.

## Contributions

Very much welcome! The goal is to keep Luvachat focused and easy to self-host, but below are some examples of what would be in scope:

- Better unread and notification controls
- More powerful search filters
- Message editing and deletion
- Workspace administration screens
- Improved thread and conversation summaries

## License

MIT
