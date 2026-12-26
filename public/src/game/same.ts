/** Keys in order, so the same settings match however they were written down. */
const ordered = (_: string, v: unknown) =>
  v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
    : v;

export const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a, ordered) === JSON.stringify(b, ordered);
