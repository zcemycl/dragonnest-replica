import type { StepKind } from "@/game";
import { PATHS_A } from "./paths-a";
import { PATHS_B } from "./paths-b";

const PATHS = { ...PATHS_A, ...PATHS_B };

export const SkillIcon = ({
  kind,
  className,
}: {
  kind: StepKind;
  className?: string;
}) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {PATHS[kind]}
  </svg>
);
