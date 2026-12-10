# Luvachat

One package with two parts that share `src/`:

- The Cloudflare worker (API, realtime sync, MCP): `src/server.tsx`, `src/core`, `src/server`. Run it alone with `bun run dev:worker` (Vite + Cloudflare plugin, port 3000)
- The Expo app (iOS, Android and web): `src/app` (Expo Router routes), `src/components`, `src/data`, `src/lib`. It imports only types from the worker (`AppRpcClient` from `@/core/orpcFunctions`), never runtime code

The old TanStack Start frontend is archived in tanstackstart.zip.

## Best practices

- Verify changes with `bun run check` (never `bun run build`)
- Don't normalize input unnecessarily such as ids with trim for example (only normalize user entered text)
- Avoid too many error checks. Prefer shorter code for and don't rethrow exceptions for exceptional cases (global error handling is enough for the rest)

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## App rules

This is an Expo/React Native app. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

- Styling: NativeWind v4 (Tailwind CSS **v3** syntax, not v4) with `className`. Theme colors are HSL CSS variables in `src/global.css` (shadcn neutral, matching the web app). Keep `src/lib/theme.ts` (React Navigation colors) in sync with them. Merge classes with `cn` from `@/lib/utils`. UI components come from React Native Reusables (shadcn for React Native), added with `bunx @react-native-reusables/cli@latest add <component>` into `src/components/ui`.
- Layout (same as the noticebox project): no tab bar. On mobile the sidebar (`AppSidebar variant="page"`) is the start page of a stack (`app/(app)/index.tsx`) and everything else is pushed on top. From 768px wide (`useIsWideLayout`) the sidebar is fixed next to a `<Slot />` and pages draw their own header, so every screen uses `ScreenHeader` for its title and actions instead of `Stack.Screen` directly.
- Mobile stack screens use large header titles (`headerLargeTitle` in the stack's `screenOptions`, iOS only). iOS only collapses them when the scroll view is the screen's first view, so a screen's root wrapper has no background or other styles (the stack's `contentStyle` gives the background) and the scroll view comes first. Screens with a composer use a small title instead
- Nothing may render under the mobile navigation header (same as the noticebox project): every `ScrollView`, `FlatList` and `LegendList` spreads `{...automaticContentInset}` from `@/lib/layout` (`contentInsetAdjustmentBehavior="automatic"` on iOS only, since on web some components pass the key on to a DOM element) (it also insets the bottom on iOS, so only add bottom safe area padding on other platforms). Don't put fixed content directly below the header on mobile: use `Stack.SearchBar` for search fields and a list's `ListHeaderComponent` for the rest. Wide screens draw their own header, so they can keep inline inputs.
- Data: `src/data` holds the TanStack Query options, realtime cache updates and websocket sync (`sync.ts`), ported from the old web app. Server types are re-exported from `src/data/types.ts` (type-only imports from the server).
- The app targets iOS, Android and web. Web runs as a single page app (`web.output: "single"`) served by the Luvachat worker and uses its cookie based web auth, while native uses bearer tokens. Put platform differences in `.web.ts` files (see `src/lib/auth.web.ts`). Dev: `bun run dev` runs the worker (port 3000), the hub (`src/hub`, port 8787) and the Expo dev server together (merged output, so Expo's keyboard shortcuts don't work; open web at localhost:8081). `bun run ios` / `bun run android` builds and installs the dev client, which then connects to it.
- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Never use Expo Go. The app uses a development build (expo-dev-client): `bun run ios` / `bun run android` builds it, then `bun run start` serves JS to it.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Messages are rich text from react-native-enriched-html: the composer sends `enrichedHtml` and the server sanitizes it and derives the plain text `content` and mentions from it (`src/core/enrichedHtml.ts`). Show `enrichedHtml` with `EnrichedText` and fall back to `content` (older messages have Tiptap JSON, which native doesn't render). Mentions are `<mention data-user-id="…">`
- Keyboard handling uses react-native-keyboard-controller (no web version, so wrap it in a `.web.tsx` split), not React Native's `KeyboardAvoidingView`: chats use `MessageList` (KeyboardAwareLegendList with the composer in a `KeyboardStickyView`, the one list that sets `contentInsetAdjustmentBehavior="never"` and pads for the header itself, since the automatic inset doubles up with the keyboard-aware insets), other screens with a composer use `ComposerDock`
