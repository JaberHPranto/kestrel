// Bundles the plugin and loader into dist/ with their dependencies inlined, so a project can
// install this package from a folder or a git URL with nothing else to fetch.
import { writeFile } from "node:fs/promises";
import { build } from "esbuild";

const shared = {
  bundle: true,
  platform: "node",
  target: "node20",
  external: ["node:*"],
  logLevel: "warning",
};

await build({
  ...shared,
  entryPoints: ["src/vite.ts"],
  format: "esm",
  outfile: "dist/vite.js",
});
await build({
  ...shared,
  entryPoints: ["src/loader.ts"],
  format: "cjs",
  outfile: "dist/loader.cjs",
  // webpack calls module.exports directly.
  footer: { js: "module.exports = module.exports.default;" },
});
await writeFile(
  "dist/vite.d.ts",
  `export interface KestrelSourceOptions {
  /** Also stamp component call sites like <Button>, not only DOM elements. Default true. */
  components?: boolean;
  /** Paths are written relative to this folder. Default: Vite's root. */
  root?: string;
}
export declare function kestrelSource(options?: KestrelSourceOptions): any;
`
);
