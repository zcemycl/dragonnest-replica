import type { ReactNode } from "react";
import type { StepKind } from "@/game";

/** A skill's icon is its first step's; "attack" is the touch screen's attack button. */
export const PATHS: Record<StepKind | "attack", ReactNode> = {
  channel: (
    <>
      <path d="M3 12h4" />
      <path d="m7 12 3-4 3 8 3-6 2 2h3" />
    </>
  ),
  guard: (
    <>
      <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />
      <path d="M8 10h8" />
      <path d="M8 13h8" />
    </>
  ),
  sniper: (
    <>
      <path d="M3 12h17" />
      <path d="m16 8 4 4-4 4" />
      <circle cx="11" cy="12" r="5" />
      <path d="M11 4v3M11 17v3" />
    </>
  ),
  rain: (
    <>
      <path d="m4 4 6 6M6 10h4V6" />
      <path d="m11 3 7 7M14 10h4V6" />
      <path d="m7 12 7 7M10 19h4v-4" />
    </>
  ),
  shower: (
    <>
      <path d="M3 19C5 5 13 2 19 13" />
      <path d="m14 11 5 2 1-5" />
      <path d="M11 21h10" />
    </>
  ),
  drill: (
    <>
      <path d="m4 4 15 15" />
      <path d="M19 11v8h-8" />
      <path d="M5 11c3 3 8-1 6-4M10 16c3 3 8-1 6-4" />
    </>
  ),
  dive: (
    <>
      <path d="m5 3 7 8 7-8" />
      <path d="M12 11v10" />
      <path d="m8 17 4 4 4-4" />
    </>
  ),
  soar: (
    <>
      <path d="M12 21v-4c-5 0-6-6 0-6s5-6-1-6" />
      <path d="m8 7 3-3 3 3" />
    </>
  ),
  ward: (
    <>
      <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />
      <path d="M12 8v8M9 11h6" />
    </>
  ),
  beacon: (
    <>
      <path d="M12 3c2 2 2 4 0 6-2-2-2-4 0-6z" />
      <path d="M12 9v12" />
      <path d="M8 14h8" />
      <path d="M5 6 3 4M19 6l2-2" />
    </>
  ),
  fan: (
    <>
      <path d="M12 21 4 8M12 21 9 4M12 21l3-17M12 21l8-13" />
      <path d="M3 8a14 14 0 0 1 18 0" />
    </>
  ),
  explode: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5 19 19M19 5l-3.5 3.5M8.5 15.5 5 19" />
    </>
  ),
  flipkick: (
    <>
      <path d="M17 18a8 8 0 1 0-10 0" />
      <path d="m7 13 0 5-5 0M12 12l8-8M16 4h4v4" />
    </>
  ),
  kick: (
    <>
      <circle cx="18" cy="12" r="2" />
      <path d="M16 13 11 14 3 6M11 14l1 8M16 4l1 3M22 7l-2 2" />
    </>
  ),
  sanctum: (
    <>
      <ellipse cx="12" cy="18" rx="9" ry="3" />
      <path d="M8 16V9M12 17V4M16 16V7" />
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
  cross: (
    <>
      <path d="M12 2v17M6 7h12" />
      <path d="M3 21h18M7 19l-2 2M17 19l2 2" />
    </>
  ),
  attack: (
    <>
      <path d="M12 22 8.5 17V4L12 1.5 15.5 4v13z" />
      <path d="M5 17h14" />
    </>
  ),
};
