import { classById, useHud } from "@/game";
import { tintVars } from "./bits";

/** Full-screen name card, shown while the arena is being built. */
export function Splash() {
  const c = classById(useHud((s) => s.classId));
  return (
    <div className="absolute inset-0 overflow-hidden" style={tintVars(c.tint)}>
      <div className="absolute inset-x-0 bottom-[12%] text-center">
        <p className="gilded animate-title text-[clamp(3.2rem,13vw,11rem)] leading-none">
          {c.name}
        </p>
        <p className="wide mt-3 animate-rise text-lg text-(--core) [animation-delay:500ms] md:text-2xl">
          {c.epithet}
        </p>
        <div className="pointer-events-none absolute inset-x-0 top-[38%] h-1 animate-flare bg-[radial-gradient(closest-side,white,var(--tint)_35%,transparent)] blur-[1px]" />
        <div className="pointer-events-none absolute inset-x-[20%] top-[20%] h-16 animate-flare bg-[radial-gradient(closest-side,var(--tint),transparent)] opacity-70 blur-xl" />
      </div>
    </div>
  );
}
