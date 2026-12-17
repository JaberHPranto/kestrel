/** Ranks class names for a query: prefix matches first, then substring matches. Supports variant prefixes (hover:bg-…). */
export function searchClasses(
  names: readonly string[],
  query: string,
  exclude: ReadonlySet<string>,
  limit = 8
): string[] {
  const q = query.trim();
  if (!q) {
    return [];
  }
  const cut = q.lastIndexOf(":");
  const variant = cut === -1 ? "" : q.slice(0, cut + 1);
  const base = q.slice(cut + 1);
  if (!base) {
    return [];
  }
  const starts: string[] = [];
  const contains: string[] = [];
  for (const name of names) {
    if (exclude.has(variant + name)) {
      continue;
    }
    if (name.startsWith(base)) {
      starts.push(name);
    } else if (contains.length < limit && name.includes(base)) {
      contains.push(name);
    }
  }
  starts.sort((a, b) => a.length - b.length || a.localeCompare(b));
  return [...starts, ...contains].slice(0, limit).map((name) => variant + name);
}
