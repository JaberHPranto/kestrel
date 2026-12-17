# Brand

| File                      | Use                                                                         |
| ------------------------- | --------------------------------------------------------------------------- |
| `banner.jpg`              | README banner (artwork still spells it Kestral; needs a new export)         |
| `logo-lockup.png`         | Store listing header                                                        |
| `mark.svg`                | App mark (graphite tile, selection corners, kestrel in flight), 24px and up |
| `mark-small.svg`          | Below 24px the corners drop out                                             |
| `mascot-sprite-sheet.png` | Source sheet for the mascot states                                          |

Toolbar icons (`apps/extension/public/icon/*.png`) are rendered from the two SVGs.

## Colors

| Token       | Hex       | Meaning                            |
| ----------- | --------- | ---------------------------------- |
| graphite    | `#1D2026` | Text, primary buttons, HUD toolbar |
| slate       | `#5D6673` | Secondary text                     |
| mist        | `#F1F2F4` | Fields, secondary buttons          |
| hairline    | `#E3E5E9` | Borders and dividers               |
| ultramarine | `#2F5BFF` | Selection, changed values          |
| ruler       | `#FFD43B` | Distances and the spacing ruler    |

Type: Instrument Sans for the interface, Geist Mono only for code (class names, values). Both ship with
the extension (`public/fonts`), under the SIL Open Font License.

## Mascot states

The sprite sheet is sliced into `apps/extension/src/assets/mascot/<state>.png` (256 × 256, transparent).

| State        | Use                     |
| ------------ | ----------------------- |
| `idle`       | Extension popup         |
| `hovering`   | Inspector activation    |
| `inspecting` | Element selection       |
| `success`    | Action completed        |
| `coding`     | Tailwind editing        |
| `loading`    | Processing              |
| `error`      | Failed operation        |
| `help`       | Tooltips and onboarding |
| `capturing`  | Screenshot capture      |
| `resolved`   | Agent completed a task  |
| `agent-mode` | MCP communication       |
| `sleeping`   | Inactive state          |
