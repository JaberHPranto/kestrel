import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { TailwindSources } from "./engine";

const require = createRequire(import.meta.url);
const dir = require
  .resolve("tailwindcss/package.json")
  .replace(/package\.json$/u, "");

/** The real Tailwind stylesheets from node_modules, for tests. */
export const testSources: TailwindSources = {
  theme: readFileSync(`${dir}theme.css`, "utf8"),
  utilities: readFileSync(`${dir}utilities.css`, "utf8"),
};
