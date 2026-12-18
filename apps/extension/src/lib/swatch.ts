/**
 * Steady colors for sites and tags: the same name always gets the same color, so you
 * can spot "card" or "linear.app" across the panel and the workspace at a glance.
 * Ultramarine and ruler yellow are left out on purpose: they mean selection and distance.
 */

/** FNV-1a: cheap, and spreads short words like "card" and "pricing" well. */
function hashOf(text: string): number {
  let hash = 0x81_1c_9d_c5;
  for (const char of text.toLowerCase()) {
    // biome-ignore lint/suspicious/noBitwiseOperators: FNV-1a is defined with XOR
    hash ^= char.charCodeAt(0);
    // biome-ignore lint/suspicious/noBitwiseOperators: keep the hash an unsigned 32-bit int
    hash = Math.imul(hash, 0x01_00_01_93) >>> 0;
  }
  return hash;
}

const SITE_COLORS = [
  "#7C5CFF",
  "#E8743B",
  "#22A05A",
  "#0E9AA7",
  "#D6457A",
  "#8A6B4E",
  "#5D6673",
] as const;

/** A solid chip color for a site. */
export function siteColor(host: string): string {
  return SITE_COLORS[hashOf(host) % SITE_COLORS.length] ?? "#5D6673";
}

export interface Tint {
  /** Soft background. */
  bg: string;
  /** Text and the solid fill when the tag is picked. */
  fg: string;
}

const TAG_TINTS: readonly Tint[] = [
  { bg: "#EFEAFF", fg: "#5B3FD1" },
  { bg: "#FFEDE0", fg: "#A6501A" },
  { bg: "#E3F5EC", fg: "#1F7A4D" },
  { bg: "#DDF3F4", fg: "#0B6F78" },
  { bg: "#FCE7EF", fg: "#A8325C" },
  { bg: "#EEF0DA", fg: "#5F6B12" },
  { bg: "#F2EAE3", fg: "#7A5433" },
];

export function tagTint(tag: string): Tint {
  return (
    TAG_TINTS[hashOf(tag) % TAG_TINTS.length] ?? {
      bg: "#EDEFF2",
      fg: "#4A525E",
    }
  );
}
