import type { Tint } from "@/game";

export const css = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
export const tintVars = (t: Tint) =>
  ({
    "--core": css(t[0]),
    "--tint": css(t[1]),
    "--deep": css(t[2]),
  }) as React.CSSProperties;
