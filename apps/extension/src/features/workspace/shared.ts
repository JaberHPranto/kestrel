import type { LibraryEntry, LibraryKind } from "../../lib/library-store";

export type Kind = "all" | LibraryKind;

export const KIND_NAMES: Record<Kind, string> = {
  all: "Everything",
  component: "Elements",
  svg: "SVGs",
  screenshot: "Images",
};

/** Singular, for one item's label. */
export const KIND_ONE: Record<LibraryKind, string> = {
  component: "Element",
  svg: "SVG",
  screenshot: "Image",
};

export const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

export const shortDate = (time: number) =>
  new Date(time).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

export const longDate = (time: number) =>
  new Date(time).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** Each site gets a steady color chip, so its items are easy to spot across the board. */
const SITE_COLORS = [
  "#7C5CFF",
  "#E8743B",
  "#22A05A",
  "#2F5BFF",
  "#D6457A",
  "#0E9AA7",
  "#B8860B",
];
export function siteColor(host: string): string {
  let hash = 0;
  for (const char of host) {
    hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  }
  return SITE_COLORS[hash % SITE_COLORS.length] ?? "#5D6673";
}

export function matchesQuery(entry: LibraryEntry, query: string) {
  const text = [
    entry.title,
    entry.note,
    entry.source.url,
    entry.source.title,
    ...entry.tags,
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .every((word) => text.includes(word));
}

/** Values with how many entries have each, most first. */
export function countBy(
  entries: readonly LibraryEntry[],
  key: (e: LibraryEntry) => string[]
): [string, number][] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const value of key(entry)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export async function copyImage(image: string) {
  const blob = await (await fetch(image)).blob();
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
