# Decisions

Newest first.

| Date       | Decision                                                                                                                                                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-17 | Live editing compiles only the classes a page lacks, with Tailwind's own compiler in the side panel (`theme(reference inline)`, so no theme variables leak into the page). The CSS goes into a constructed stylesheet, which page CSP doesn't block. |
| 2026-12-17 | shadcn tokens are detected from the page's `:root` variables and mapped with `@theme inline`, so `bg-primary` and `rounded-lg` compile against the page's own values.                                                                                |
| 2026-12-17 | Changes go straight to `main`; no feature branches or PRs for now. CodeRabbit is not used.                                                                                                                                                           |
| 2026-12-17 | Personal tool for now; publish to the Chrome Web Store if it holds up. Store title: "Kestrel — CSS & Tailwind Inspector for AI Agents".                                                                                                              |
| 2026-12-17 | Both surfaces: a small on-page HUD (shadow root) for the overlay and quick tools, and Chrome's side panel for detail views.                                                                                                                          |
| 2026-12-17 | Name: Kestrel (the repo was renamed from kestral). Mascot: a kestrel in 12 states.                                                                                                                                                                   |
| 2026-12-17 | Yoinked items are stored in a structured library: each item keeps its type (component, SVG, image, palette, screenshot), source URL, page title, capture date, tags and notes, so the library can be filtered and organized later.                   |
| 2026-12-17 | Light-first visual direction: drafting-instrument look, Instrument Sans + Geist Mono, ultramarine for selection, ruler yellow for distances.                                                                                                         |
| 2026-12-17 | Permissions: `activeTab` + `scripting`; the content script is injected on demand. No standing host access.                                                                                                                                           |
| 2026-12-17 | Stack: WXT, React 19, Tailwind v4, TypeScript 7, Vitest, Biome (Ultracite), Lefthook, pnpm workspace.                                                                                                                                                |
