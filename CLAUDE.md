# Kestrel — notes for coding agents

Chrome MV3 extension (WXT + React 19 + Tailwind v4) plus pure TypeScript packages, in a pnpm workspace.

## Commands

- `pnpm install` · `pnpm dev` · `pnpm build`
- `pnpm typecheck` · `pnpm test` · `pnpm check` (Biome/Ultracite) · `pnpm fix`
- Always use pnpm. Run all three checks before committing.

## Conventions

- Feature folders: code lives under `apps/extension/src/features/<domain>`, grouped by what it is about (inspector, hud, panel, popup), not by file type.
- Logic that doesn't need the DOM or Chrome APIs goes in `packages/*` with Vitest tests next to it (`*.test.ts`, explicit imports from `vitest`).
- Messages between contexts are declared once in `src/lib/messaging.ts` (`ProtocolMap`); add new ones there with a direction comment.
- Design tokens are in `src/styles/theme.css`, all in px. The on-page HUD renders inside the host page's shadow root, where rem follows the page's font size and `@property` is ignored, so never switch tokens to rem and keep the `@property` fallbacks in `content.css`.
- Colors mean something: ultramarine marks selection and changed values, ruler yellow marks distances, green hatch is padding, orange hatch is margin or gap.
- Mascot images: use `<Mascot state="…" />`; the state ↔ use mapping is in `docs/brand/README.md`. The mascot is decorative (`alt=""`); text beside it carries the meaning.
- The product name is `BRAND_NAME` in `src/lib/brand.ts`; don't hard-code it in UI strings.
- Tailwind work goes through `@kestrel/tw-engine`: `createTailwindEngine` (autocomplete, validation, compile), `suggestClasses` (CSS → Tailwind) and token reading. The content script imports only `@kestrel/tw-engine/tokens` to keep its bundle small.
- Commit straight to `main`; no feature branches or pull requests.
- Permissions stay minimal: `activeTab` + `scripting`, content script injected on demand. Don't add host permissions.
