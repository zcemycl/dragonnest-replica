import type { ReactNode } from "react";
import type { StepKind } from "@/game";

export const PATHS_B: Partial<Record<StepKind, ReactNode>> = {
  spin: (
    <>
      <path d="M20 7a9 9 0 1 0 1 7" />
      <path d="M21 3v5h-5" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  charge: (
    <>
      <path d="M3 12h13M3 7h7M3 17h7" />
      <path d="m13 5 8 7-8 7" />
    </>
  ),
  leap: (
    <>
      <path d="M4 15C5 5 15 3 18 12" />
      <path d="m14 10 4 4 3-5" />
      <path d="M3 20h18M8 17l-2 3M16 17l2 3" />
    </>
  ),
  waves: (
    <>
      <path d="M5 4c5 3 5 13 0 16" />
      <path d="M10 3c6 4 6 14 0 18" />
      <path d="M15 2c8 5 8 15 0 20" />
    </>
  ),
  beam: (
    <>
      <circle cx="5" cy="12" r="2.5" />
      <path d="M9 12h13M9 8.5l11-3M9 15.5l11 3" />
    </>
  ),
  meteor: (
    <>
      <circle cx="8" cy="16" r="4.5" />
      <path d="m12 12 8-9M9 9l5-6M15 15l6-6" />
    </>
  ),
  nova: (
    <>
      <path d="m12 2 2.2 7L21 7l-4 5 4 5-6.8-2L12 22l-2.2-7L3 17l4-5-4-5 6.8 2z" />
    </>
  ),
  vortex: (
    <>
      <path d="M12 12c0-3 5-3 5 1s-6 6-10 2S7 4 13 4s9 6 7 11" />
      <circle cx="12" cy="12" r=".6" />
    </>
  ),
  volley: (
    <>
      <path d="M3 21 20 4M14 4h6v6" />
      <path d="m3 13 8-8M11 21l8-8" />
    </>
  ),
  roller: (
    <>
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1.6" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  flurry: (
    <>
      <path d="M3 4 21 20M21 4 3 20M12 2v20" />
    </>
  ),
  pillars: (
    <>
      <path d="M5 21V11M12 21V3M19 21V8M2 21h20" />
      <path d="m9.5 6 2.5-3 2.5 3" />
    </>
  ),
  tornado: (
    <>
      <path d="M3 4h18M5 8.5h14M8 13h10M10 17h5M12 21h1" />
    </>
  ),
  blow: (
    <>
      <path d="M10 3h9v7c0 5-4.5 9-4.5 9S10 15 10 10z" />
      <path d="M2 8h5M2 12h6M2 16h5" />
    </>
  ),
  finisher: (
    <>
      <path d="M12 22 8.5 17V4L12 1.5 15.5 4v13z" />
      <path d="M5 17h14" />
    </>
  ),
  cross: (
    <>
      <path d="M12 2v17M6 7h12" />
      <path d="M3 21h18M7 19l-2 2M17 19l2 2" />
    </>
  ),
};
