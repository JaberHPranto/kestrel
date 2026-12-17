import type { TailwindEngine, TokenProfile } from "@kestrel/tw-engine";
import { createTailwindEngine } from "@kestrel/tw-engine";
import theme from "tailwindcss/theme.css?raw";
import utilities from "tailwindcss/utilities.css?raw";

const engines = new Map<string, Promise<TailwindEngine>>();

/** One engine per token profile: pages with the same tokens share it. */
export function loadEngine(profile: TokenProfile): Promise<TailwindEngine> {
  const key = JSON.stringify(profile);
  let engine = engines.get(key);
  if (!engine) {
    engine = createTailwindEngine({ theme, utilities }, profile);
    engines.set(key, engine);
  }
  return engine;
}
