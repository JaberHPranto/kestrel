/**
 * Small color matching without a color library, light enough for the page script: hex and
 * oklch() in, OKLab distance out. Tailwind's palette is written in oklch, so it reads directly.
 */

export interface Lab {
  a: number;
  b: number;
  l: number;
}

export interface PaletteMatch {
  /** OKLab distance: under 0.012 looks the same, over 0.04 is clearly different. */
  distance: number;
  /** "red-500", or a token name like "primary". */
  name: string;
}

const HEX = /^#(?<hex>[\da-f]{3}|[\da-f]{6})$/iu;
const OKLCH =
  /^oklch\(\s*(?<l>[\d.]+)(?<pct>%?)\s+(?<c>[\d.]+)\s+(?<h>[\d.]+)\s*(?:\/[^)]*)?\)$/iu;
const THEME_COLOR = /--color-(?<name>[\w-]+):\s*(?<value>[^;]+);/gu;

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** #rgb or #rrggbb to OKLab. */
export function hexToLab(value: string): Lab | null {
  let hex = HEX.exec(value.trim())?.groups?.hex;
  if (!hex) {
    return null;
  }
  if (hex.length === 3) {
    hex = [...hex].map((c) => c + c).join("");
  }
  const channel = (i: number) =>
    linear(Number.parseInt(hex.slice(i, i + 2), 16));
  const r = channel(0);
  const g = channel(2);
  const b = channel(4);
  const l = Math.cbrt(
    0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_992_9 * b
  );
  const m = Math.cbrt(
    0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b
  );
  const s = Math.cbrt(
    0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b
  );
  return {
    l: 0.210_454_255_3 * l + 0.793_617_785 * m - 0.004_072_046_8 * s,
    a: 1.977_998_495_1 * l - 2.428_592_205 * m + 0.450_593_709_9 * s,
    b: 0.025_904_037_1 * l + 0.782_771_766_2 * m - 0.808_675_766 * s,
  };
}

/** oklch(L% C H) or oklch(L C H) to OKLab. */
export function oklchToLab(value: string): Lab | null {
  const groups = OKLCH.exec(value.trim())?.groups;
  if (!groups) {
    return null;
  }
  const l = Number(groups.l) / (groups.pct ? 100 : 1);
  const c = Number(groups.c);
  const h = (Number(groups.h) * Math.PI) / 180;
  return { l, a: c * Math.cos(h), b: c * Math.sin(h) };
}

export const toLab = (value: string): Lab | null =>
  hexToLab(value) ?? oklchToLab(value);

/** The named colors in a Tailwind theme stylesheet (theme.css or a project's @theme). */
export function parseThemePalette(css: string): Map<string, Lab> {
  const palette = new Map<string, Lab>();
  for (const match of css.matchAll(THEME_COLOR)) {
    const { name, value } = match.groups ?? {};
    const lab = value ? toLab(value) : null;
    if (name && lab) {
      palette.set(name, lab);
    }
  }
  return palette;
}

const distance = (x: Lab, y: Lab) =>
  Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);

/** The palette color closest to `value` (hex or oklch). */
export function nearestInPalette(
  value: string,
  palette: ReadonlyMap<string, Lab>
): PaletteMatch | null {
  const target = toLab(value);
  if (!target) {
    return null;
  }
  let best: PaletteMatch | null = null;
  for (const [name, lab] of palette) {
    const d = distance(target, lab);
    if (!best || d < best.distance) {
      best = { name, distance: d };
    }
  }
  return best;
}
