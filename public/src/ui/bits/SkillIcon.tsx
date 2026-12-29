import type { StepKind } from "@/game";
import { PATHS } from "./paths";

export const SkillIcon = ({
  kind,
  className,
}: {
  kind: StepKind | "attack";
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
