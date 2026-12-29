import { AIR_RAIN, AIR_SNIPE } from "@/constants";

export function airSnipeHeight(f: number, from = 0) {
  const { off, top, fall, touch, up, sink } = AIR_SNIPE,
    peak = Math.max(up, from); // from: how high she already is, out of a handspring
  if (f >= touch) return 0;
  if (f <= off) return from;
  if (f <= top)
    return from + (peak - from) * (1 - (1 - (f - off) / (top - off)) ** 2.2);
  if (f <= fall) return peak - sink * ((f - top) / (fall - top)) ** 2;
  return (peak - sink) * (1 - ((f - fall) / (touch - fall)) ** 2);
}

export function airRainHeight(f: number, from = 0) {
  const { off, top, end, touch, up, sink } = AIR_RAIN;
  if (f >= touch) return 0;
  if (f <= top) {
    // from: how high she already is, when called in a jump
    const x = Math.max(0, (f - off) / (top - off));
    return from + (up - from) * (1 - (1 - x) ** 2.2);
  }
  if (f <= end) return up - sink * ((f - top) / (end - top)) ** 2;
  return (up - sink) * (1 - ((f - end) / (touch - end)) ** 2);
}
