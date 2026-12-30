import type { ReactNode } from "react";
import type { ClassId, FightMode } from "@/types";

export type UiIconName =
  ClassId | FightMode | "settings" | "preview" | "scene" | "debug" | "enter";

const PATHS: Record<UiIconName, ReactNode> = {
  // a mace
  cleric: (
    <>
      <circle cx="15.5" cy="8.5" r="4" />
      <path d="M12.7 11.3 4 20M15.5 4.5V2M19.5 8.5H22M18.3 5.7 20 4" />
    </>
  ),
  // a bow and arrow
  archer: (
    <>
      <path d="M6 3c9 1 14 6 15 15M6 3l15 15M3 21 14 10" />
      <path d="M9.5 10H14v4.5" />
    </>
  ),
  // a sword
  normal: (
    <>
      <path d="M14.5 14.5 4 4v4l8.5 8.5" />
      <path d="m11 18 7-7M15 15l5 5" />
    </>
  ),
  // a skull
  abyss: (
    <>
      <path d="M12 3a8 8 0 0 0-5 14.2V21h10v-3.8A8 8 0 0 0 12 3Z" />
      <circle cx="9" cy="11.5" r="1.5" />
      <circle cx="15" cy="11.5" r="1.5" />
      <path d="M10.5 21v-3M13.5 21v-3" />
    </>
  ),
  // a cog
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
    </>
  ),
  // an eye
  preview: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  // a bug
  // a land of hills under the sun
  scene: (
    <>
      <path d="m3 19 6-9 4 6 3-4 5 7z" />
      <circle cx="17" cy="6" r="2" />
    </>
  ),
  debug: (
    <>
      <rect x="8" y="8" width="8" height="12" rx="4" />
      <path d="M9 8a3 3 0 0 1 6 0M12 12v8M8 11 4 9M8 14H3M8 17l-4 3M16 11l4-2M16 14h5M16 17l4 3" />
    </>
  ),
  // through a gate
  enter: (
    <>
      <path d="M14 3h6v18h-6" />
      <path d="M3 12h12M11 8l4 4-4 4" />
    </>
  ),
};

/** The lobby's button icons, beside their labels. */
export const UiIcon = ({ name }: { name: UiIconName }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-5 shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {PATHS[name]}
  </svg>
);
