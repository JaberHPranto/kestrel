import type { StampOptions } from "./stamp";
import { isProjectFile, stampSource } from "./stamp";

export type KestrelSourceOptions = Partial<StampOptions>;

/** The parts of a Vite plugin this uses, so the package doesn't depend on Vite itself. */
interface VitePlugin {
  apply: "serve";
  configResolved: (config: { root: string }) => void;
  enforce: "pre";
  name: string;
  transform: (
    code: string,
    id: string
  ) => ReturnType<typeof stampSource> | undefined;
}

const QUERY = /\?.*$/u;

/**
 * Stamps JSX elements with their source location while the dev server runs (`vite`), so Kestrel
 * notes can say which file and line to change. Production builds are never touched.
 *
 * ```ts
 * import { kestrelSource } from "@kestrel/source/vite";
 * export default defineConfig({ plugins: [kestrelSource(), react()] });
 * ```
 */
export function kestrelSource(options: KestrelSourceOptions = {}): VitePlugin {
  let root = options.root ?? process.cwd();
  return {
    name: "kestrel-source",
    // Before the React plugin compiles JSX away.
    enforce: "pre",
    apply: "serve",
    configResolved(config) {
      root = options.root ?? config.root;
    },
    transform(code, id) {
      const file = id.replace(QUERY, "");
      if (!isProjectFile(file)) {
        return;
      }
      return stampSource(code, file, { ...options, root }) ?? undefined;
    },
  };
}
