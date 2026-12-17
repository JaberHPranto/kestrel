import type { StampOptions } from "./stamp";
import { isProjectFile, stampSource } from "./stamp";

/** The parts of the webpack and Turbopack loader context this uses. */
interface LoaderContext {
  callback: (error: Error | null, code?: string, map?: unknown) => void;
  getOptions?: () => Partial<StampOptions>;
  resourcePath: string;
  rootContext?: string;
}

/**
 * A webpack and Turbopack loader that stamps JSX elements with their source location. Add it
 * only for development; see the package README for the Next.js config.
 */
export default function kestrelSourceLoader(
  this: LoaderContext,
  source: string,
  map?: unknown
) {
  const options = this.getOptions?.() ?? {};
  if (
    process.env.NODE_ENV === "production" ||
    !isProjectFile(this.resourcePath)
  ) {
    this.callback(null, source, map);
    return;
  }
  const root = options.root ?? this.rootContext ?? process.cwd();
  const result = stampSource(source, this.resourcePath, { ...options, root });
  this.callback(null, result?.code ?? source, result?.map ?? map);
}
