<p align="center">
  <img
    src="docs/brand/banner.jpg"
    alt="Kestrel: visual CSS and Tailwind inspector for AI agents"
  >
</p>

# Kestrel

A Chrome extension for frontend work in Tailwind and shadcn: inspect any element, edit it in Tailwind,
and hand the change to your coding agent.

**Status:** Phases 1–3 are done. Phase 4 is under way: the AI design review and "Why is this off?" work (see [Roadmap](#roadmap)).

- **Inspect and edit:** box model, distances and the element's Tailwind classes, edited live with autocomplete,
  your shadcn tokens, spacing handles, typography controls and undo.
- **Hand work to Claude Code:** notes on elements, **Copy for Claude Code** on any element, and source lines from
  `@kestrel/source` so the agent opens the right file and line.
- **Yoink and keep:** colors, fonts and SVGs from any page, elements as JSX and pictures, a library with tags, and a
  workspace that sends saved items into your project as reference folders.
- **Design review:** a model looks at a picture of the selection's area or the visible screen, with its measured
  spacing, type and contrast, and lists what to fix; try each fix live or turn it into a note. Runs on your own
  OpenRouter key.
- **Why is this off?:** select an element and ask; Kestrel measures it, its neighbours and their layout CSS, and the
  answer traces the cause to specific properties, with a fix to try or note.

## Try it

```bash
pnpm install
pnpm build                 # production build → apps/extension/.output/chrome-mv3
```

Load it in Chrome: `chrome://extensions` → turn on Developer mode → **Load unpacked** → pick
`apps/extension/.output/chrome-mv3`.

For development with hot reload, run `pnpm dev`. WXT opens a browser with the extension loaded. On
Linux, point it at your Chrome with a `web-ext.config.ts` (git-ignored) in `apps/extension`:

```ts
import { defineWebExtConfig } from "wxt";
export default defineWebExtConfig({
  binaries: { chrome: "/usr/bin/google-chrome" },
});
```

### Using it

| Action                                | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Turn the inspector on or off          | Toolbar button → **Start inspecting**, or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd>                                                                                                                                                                                                                                                                                                                                                                                               |
| Open or close the side panel          | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> on Mac), **Open panel** in the toolbar, or the popup                                                                                                                                                                                                                                                                                                                                       |
| Select an element                     | Click it (the page doesn't receive the click)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Point Claude Code at an element       | Select it → Inspect tab → **Copy for Claude Code**: its text, where it sits, its source file and line (with `@kestrel/source`), then the selector. Paste it after your request, e.g. "Increase the padding of this:"                                                                                                                                                                                                                                                                 |
| Measure                               | Select an element, hold <kbd>Alt</kbd> on its own, point at another                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Parent / first child                  | <kbd>↑</kbd> / <kbd>↓</kbd>                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Clear selection, then turn off        | <kbd>Esc</kbd>, <kbd>Esc</kbd>                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Edit classes                          | Side panel → **Tailwind**: type a class and press Enter; click a class to switch it off                                                                                                                                                                                                                                                                                                                                                                                              |
| Change type                           | Side panel → **Tailwind** → **Type**: size, weight, line height, letter spacing, alignment                                                                                                                                                                                                                                                                                                                                                                                           |
| See an element's CSS in a card        | Press <kbd>I</kbd> (or the `{ }` button) to show a card beside the element: font, weight, size, line height, letter spacing, color, background, padding, margin, radius, border, layout and its classes. It follows the pointer, shows the selection when you point at nothing else, never covers the element, and stays on across pages until you press <kbd>I</kbd> again                                                                                                          |
| Read type on the page                 | Press <kbd>T</kbd> (or the T button) and point at text: font, size / line height, weight, color                                                                                                                                                                                                                                                                                                                                                                                      |
| Try the next value                    | Hover a class for **−** / **+**, or focus it and press <kbd>↑</kbd> / <kbd>↓</kbd> (`gap-3` → `gap-4`)                                                                                                                                                                                                                                                                                                                                                                               |
| Change padding or margin              | Drag the green (padding) or orange (margin) handles; <kbd>Shift</kbd> for 1px steps                                                                                                                                                                                                                                                                                                                                                                                                  |
| Show or hide spacing handles          | The spacing button in the toolbar                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Undo the latest edit                  | <kbd>Ctrl</kbd>+<kbd>Z</kbd> (<kbd>⌘</kbd>+<kbd>Z</kbd>) on the page, or **Undo** in the Tailwind tab                                                                                                                                                                                                                                                                                                                                                                                |
| Use your own theme tokens             | Side panel → **Tailwind** → **Project theme** → choose or paste `globals.css`                                                                                                                                                                                                                                                                                                                                                                                                        |
| Pick a color                          | Press <kbd>C</kbd> (or the drop button) and click anywhere on screen. The hex is copied; the card shows your token or the nearest Tailwind color and copies bg-, text- and border- classes                                                                                                                                                                                                                                                                                           |
| See the page's colors, fonts and SVGs | Side panel → **Page**: every color with its token or Tailwind name, every font with its weights and sizes, **Copy as @theme**, and the page's SVGs to copy or save                                                                                                                                                                                                                                                                                                                   |
| Yoink an element                      | Press <kbd>Y</kbd> (or the crop button) and click an element: **Copy JSX**, **Copy image**, **Copy SVG**, or **Save to library**. <kbd>↑</kbd> steps out to the parent                                                                                                                                                                                                                                                                                                               |
| Your library                          | Side panel → **Library**: everything you saved, from any site, with its size, site and tags. Search, filter by kind, click a tag to filter by it, and open a row to edit its title, tags and note. **Open workspace** for the full view                                                                                                                                                                                                                                              |
| The workspace                         | Side panel → Library → **Open workspace**: every saved item on one board, filtered by kind, site and tag. Click a card for its size, note and the files Claude Code will get; tick cards to send or zip several at once                                                                                                                                                                                                                                                              |
| Hand saved items to Claude Code       | Open an item (side panel → Library, or the workspace) → **Hand to Claude Code**. **Send to project** writes `.kestrel/references/<item>/` (picture, original code, `PROMPT.md`) into your project and copies one line to paste into Claude Code; you pick the folder once. **Copy prompt + picture** needs no folder: paste the text into Claude Code, then press Ctrl+V (Alt+V on Windows) to attach the picture. In the workspace, tick several cards to send or zip them together |
| Get a design review                   | Side panel → **Review**: connect your OpenRouter key once, pick **Selection** (the element and what's around it) or **Visible screen**, say what feels off if you like, then **Review design**. Each point shows the element and the Tailwind change: **Try it** applies it on the page (**Undo** takes it back), **Add note** sends it to the Notes tab for Claude Code. **Settings** picks the model                                                                               |
| Ask why something looks off           | Select the element, then side panel → **Review** → **Why is this off?**. Ask in your words or pick a common question (alignment, extra space, size, wrapping). Kestrel sends the element with its neighbours, their layout CSS (flex and grid alignment, margins, sizing, positioning) and the edges that almost line up. The answer names the properties behind it, on which element, with a fix: **Try it**, **Undo**, **Add note**                                                |
| Leave notes for Claude Code           | Press <kbd>N</kbd> (or the note button), click an element, write what should change, press <kbd>Enter</kbd>                                                                                                                                                                                                                                                                                                                                                                          |
| Hand the notes to Claude Code         | Side panel → **Notes** → **Copy for Claude Code**, then paste. Class changes you made are included even without a note                                                                                                                                                                                                                                                                                                                                                               |
| Move the toolbar                      | The arrow button in the toolbar switches it between the bottom and top of the page                                                                                                                                                                                                                                                                                                                                                                                                   |

### Point notes at source lines (optional)

[`@kestrel/source`](packages/source/README.md) stamps each element with its file and line in your app's dev server. The line shows in the Inspect tab and goes into notes and **Copy for Claude Code**, so Claude Code opens the right line instead of searching.

Nothing gets installed in your project: build the plugin once, point an environment variable at it, and add a few lines to the dev config. Teammates without the variable get exactly the config they have today, so the change is safe to commit.

```sh
# 1. In your Kestrel clone (again after pulling changes)
pnpm build:source

# 2. In your shell profile (~/.bashrc, ~/.zshrc), then open a new terminal
export KESTREL_SOURCE=/path/to/kestrel/packages/source/dist/vite.js
```

**React with Vite** (`vite.config.ts`):

```ts
import { pathToFileURL } from "node:url";
import { defineConfig, type PluginOption } from "vite";

// Optional Kestrel source stamps (dev server only, no effect unless KESTREL_SOURCE is set).
// Opt in: export KESTREL_SOURCE=/path/to/kestrel/packages/source/dist/vite.js
// Agents: leave as is; don't add @kestrel/source to package.json.
const kestrelPath = process.env.KESTREL_SOURCE;
const kestrel: PluginOption = kestrelPath
  ? (await import(pathToFileURL(kestrelPath).href)).kestrelSource()
  : null;

export default defineConfig({
  plugins: [kestrel /* , react(), …your other plugins */],
});
```

If your `package.json` has no `"type": "module"`, Vite can't use top-level `await` in its config. Load the plugin inside `defineConfig(async () => { … return { plugins: [kestrel, …] }; })` instead.

**Next.js** (`next.config.mjs`; Turbopack, the default in Next 16, and webpack):

```js
import path from "node:path";

// Optional Kestrel source stamps (dev server only, no effect unless KESTREL_SOURCE is set).
// Opt in: export KESTREL_SOURCE=/path/to/kestrel/packages/source/dist/vite.js
// Agents: leave as is; don't add @kestrel/source to package.json.
const kestrelPath = process.env.KESTREL_SOURCE;
const kestrelLoader =
  kestrelPath && process.env.NODE_ENV !== "production"
    ? path.join(path.dirname(kestrelPath), "loader.cjs")
    : null;

const nextConfig = {
  // …your existing config
  turbopack: kestrelLoader
    ? {
        rules: {
          "*.tsx": { loaders: [kestrelLoader], as: "*.tsx" },
          "*.jsx": { loaders: [kestrelLoader], as: "*.jsx" },
        },
      }
    : {},
  webpack(config, { dev }) {
    if (dev && kestrelLoader) {
      config.module.rules.push({
        test: /\.[jt]sx$/,
        exclude: /node_modules/,
        enforce: "pre",
        use: [{ loader: kestrelLoader }],
      });
    }
    return config;
  },
};

export default nextConfig;
```

Restart the dev server, select an element, and a blue `src/…tsx:line:col` line shows under it in the Inspect tab. Options, what gets stamped and other ways to install: [`packages/source/README.md`](packages/source/README.md).

Kestrel only runs in a tab you start it in (`activeTab`), so it needs no access to your other sites.

## Repo layout

```
apps/extension/            WXT + React 19 + Tailwind v4
  src/entrypoints/         background, content (on-page HUD), sidepanel, popup, workspace
  src/features/            one folder per domain:
                           inspector · hud · panel · popup · editor · notes · color
                           yoink · assets (page tab, library) · workspace · handoff
  src/components/          mark, mascot, ui primitives (button, tabs, tags)
  src/lib/                 messaging, snapshot types, library and notes stores, project
                           hand-off, colors, brand constants
  src/styles/              theme.css (design tokens, all px), content.css, extension-page.css
packages/inspector-core/   box model, element description, notes and reference prompts — pure, unit-tested
packages/tw-engine/        Tailwind engine: compile, autocomplete, CSS → Tailwind, stepping — pure, unit-tested
packages/source/           dev-only JSX source stamps for Vite and Next.js (data-kestrel-src)
scripts/smoke/             browser smoke test (Playwright + Chrome for Testing)
docs/                      brand assets, mascot guide, decisions
```

## Checks

```bash
pnpm typecheck   # TypeScript 7, every package
pnpm test        # Vitest
pnpm check       # Biome with the Ultracite preset (pnpm fix to apply fixes)
```

Lefthook runs Biome on staged files before each commit.

The smoke test drives the real extension in Chrome for Testing:

```bash
KESTREL_E2E=1 pnpm build
CHROME=/path/to/chrome-for-testing python3 scripts/smoke/run.py
```

## Roadmap

| Phase                      | Scope                                                                                                                                                                                             | Gate                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 0 · Foundation ✓           | Monorepo, messaging, HUD and side panel shells, hover overlay, inspector-core                                                                                                                     | Overlay is accurate on your localhost app and three public sites |
| 1 · Inspect and Tailwind ✓ | Class editor with live compile, CSS → Tailwind reverse mapping, project token profiles, spacing handles                                                                                           | For one week you open Kestrel before DevTools                    |
| 2 · Agent loop ✓           | Note mode, copy-to-Claude-Code prompt, class changes as entries, `@kestrel/source` source lines. The `kestrel-bridge` MCP server is optional and deferred                                         | Notes reach Claude Code with the file and line to change         |
| 3 · Yoink and analyze ✓    | Typography, eyedropper, page colors and fonts with @theme export, copy as JSX, SVGs, element pictures, library                                                                                    | A yoinked element pastes into your app as JSX                    |
| 4 · AI assistant           | Bring your own key (OpenRouter). Done: design critique of the selection or the screen, and "Why is this off?" for one element, each with fixes to try and notes. Next: plain English → class diff |                                                                  |

The full spec lives in the project spec doc; decisions are logged in [docs/decisions.md](docs/decisions.md).
