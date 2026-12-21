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

## Set up

Nothing gets installed in your project. Build the plugin once, point an environment variable at
the build, and add a few lines to the dev config. Teammates without the variable get exactly the
config they have today, so the change is safe to commit to a shared repo.

```sh
# 1. In your Kestrel clone (again after pulling Kestrel changes)
pnpm build:source

# 2. In your shell profile (~/.bashrc, ~/.zshrc), then open a new terminal
export KESTREL_SOURCE=/path/to/kestrel/packages/source/dist/vite.js
```

## React with Vite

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
  plugins: [kestrel /* , react(), …your other plugins */],
});
```

The plugin runs first on its own, so its place in the list doesn't matter, and it works with
`@vitejs/plugin-react` and `@vitejs/plugin-react-swc`. It only runs under `vite` (the dev
server), never `vite build`.

If your `package.json` has no `"type": "module"`, Vite bundles the config as CommonJS, which has
no top-level `await` (`Module format "cjs" does not support top-level await`). Load the plugin
inside the config function instead:

```ts
export default defineConfig(async () => {
  const kestrelPath = process.env.KESTREL_SOURCE;
  const kestrel: PluginOption = kestrelPath
    ? (await import(pathToFileURL(kestrelPath).href)).kestrelSource()
    : null;
  return { plugins: [kestrel /* , react(), … */] };
});
```

## Next.js

One config covers Turbopack (the default in Next 16) and webpack (`next dev --webpack`). The
loader sits next to `vite.js` in the same build, so the same variable finds it.

```js
// next.config.mjs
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

If your config already has `turbopack.rules` or a `webpack` function, merge these into it. The
loader also does nothing when `NODE_ENV` is `production`, as a second guard.

## Check it works

Restart the dev server, start Kestrel on the page and click an element. A blue
`src/…tsx:line:col` line shows under it in the Inspect tab, and notes and **Copy for Claude
Code** include it.

## Or install it as a package

In a project that's only yours, you can link the package and import it by name:

```sh
pnpm add -D link:/path/to/kestrel/packages/source
```

```ts
// vite.config.ts
import { kestrelSource } from "@kestrel/source/vite";

export default defineConfig({ plugins: [kestrelSource(), react()] });
```

For Next.js, use `"@kestrel/source/loader"` where the config above has `kestrelLoader`. Don't
commit a `link:` install to a shared repo: the path only exists on your machine.

If TypeScript says it `Cannot find module '@kestrel/source/vite'`, check that `pnpm build:source`
ran in your Kestrel clone (the package's `dist/` is built, not checked in), then restart the
editor's TypeScript server.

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
