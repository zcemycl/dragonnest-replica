/** The least a frame rate graph's y axis spans, so a steady rate does not look like it is jumping. */
const SPAN = 6;

/** The bottom and top of a graph that fits these rates, with a little room above and below. */
export function fpsRange(rates: number[]) {
  if (!rates.length) return [0, 60] as const;
  const low = Math.min(...rates),
    high = Math.max(...rates),
    span = Math.max(SPAN, (high - low) * 1.2),
    bottom = Math.max(0, Math.floor((low + high - span) / 2));
  return [bottom, Math.ceil(bottom + span)] as const;
}
