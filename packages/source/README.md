# @kestrel/source

A dev-only build step that stamps each JSX element with the file and line it comes from:

```html
<p data-kestrel-src="src/routes/sign-in.tsx:42:7">Sign in to start lifting.</p>
```

Kestrel reads the stamp, shows it in the side panel's Inspect tab, and puts it in every note:

```
1. Change the text to "Join the Force"
   - `<p>` "Sign in to start lifting." inside main
   - Source: `src/routes/sign-in.tsx:42:7`
```

So Claude Code opens the right line instead of searching for it.

Only the dev server is affected. Production builds are left exactly as they are.

## Install

The package isn't on npm yet. Build it once in your Kestrel clone, then link it into your project:

```sh
# in kestrel/
pnpm build:source

# in your project
pnpm add -D link:../kestrel/packages/source
```

Use the path from your project to the Kestrel clone. After pulling Kestrel changes, run `pnpm build:source` again.

## Vite

```ts
// vite.config.ts
import { kestrelSource } from "@kestrel/source/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [kestrelSource(), react()],
});
```

The plugin only runs under `vite` (the dev server), never `vite build`.

If TypeScript says it `Cannot find module '@kestrel/source/vite'`, check that `pnpm build:source` ran
in your Kestrel clone (the package's `dist/` is built, not checked in), then restart the editor's
TypeScript server. Older `tsconfig` files with `"moduleResolution": "node"` are covered too.

## In a shared repo

The `link:` install only works on your machine, so don't commit it. Load the plugin from an
environment variable instead: teammates without it get exactly the config they have today.

```ts
// vite.config.ts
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
  plugins: [kestrel /* , …your plugins */],
});
```

Then, in your shell profile:

```sh
export KESTREL_SOURCE=/path/to/kestrel/packages/source/dist/vite.js
```

## Next.js with Turbopack (the default in Next 16)

```js
// next.config.mjs
const dev = process.env.NODE_ENV !== "production";

export default {
  turbopack: dev
    ? {
        rules: {
          "*.tsx": { loaders: ["@kestrel/source/loader"], as: "*.tsx" },
          "*.jsx": { loaders: ["@kestrel/source/loader"], as: "*.jsx" },
        },
      }
    : {},
};
```

## Next.js with webpack (`next dev --webpack`)

```js
// next.config.mjs
export default {
  webpack(config, { dev }) {
    if (dev) {
      config.module.rules.push({
        test: /\.[jt]sx$/,
        exclude: /node_modules/,
        enforce: "pre",
        use: [{ loader: "@kestrel/source/loader" }],
      });
    }
    return config;
  },
};
```

The loader also does nothing when `NODE_ENV` is `production`, as a second guard.

## What gets stamped

- DOM elements (`<p>`, `<button>`, `<motion.div>`), with their own line.
- Component call sites (`<Button>`, `<Card>`). A component that passes its props down to its DOM
  element (shadcn components all do) puts the **call site** on that element. A note on a button
  therefore points to the line where you used `<Button>`, not to `button.tsx`.
- Not fragments, not files in `node_modules`, and not elements that already have a stamp.

If a component passes its props to something that isn't the DOM and complains about the extra
prop, stamp DOM elements only:

```ts
kestrelSource({ components: false });
```

For the loader, pass `options: { components: false }`.
