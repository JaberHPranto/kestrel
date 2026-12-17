# Decisions

Newest first.

| Date       | Decision                                                                                                                                                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-17 | Personal tool for now; publish to the Chrome Web Store if it holds up. Store title: "Kestrel — CSS & Tailwind Inspector for AI Agents".                                                                                            |
| 2026-12-17 | Both surfaces: a small on-page HUD (shadow root) for the overlay and quick tools, and Chrome's side panel for detail views.                                                                                                        |
| 2026-12-17 | Name: Kestrel (the repo was renamed from kestral). Mascot: a kestrel in 12 states.                                                                                                                                                 |
| 2026-12-17 | Yoinked items are stored in a structured library: each item keeps its type (component, SVG, image, palette, screenshot), source URL, page title, capture date, tags and notes, so the library can be filtered and organized later. |
| 2026-12-17 | Light-first visual direction: drafting-instrument look, Instrument Sans + Geist Mono, ultramarine for selection, ruler yellow for distances.                                                                                       |
| 2026-12-17 | Permissions: `activeTab` + `scripting`; the content script is injected on demand. No standing host access.                                                                                                                         |
| 2026-12-17 | Stack: WXT, React 19, Tailwind v4, TypeScript 7, Vitest, Biome (Ultracite), Lefthook, pnpm workspace.                                                                                                                              |
