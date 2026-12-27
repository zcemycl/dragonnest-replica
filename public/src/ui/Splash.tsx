import { classById, useHud } from "@/game";
import { tintVars } from "./bits";

/** Full-screen name card, shown while the arena is being built. */
export function Splash() {
  const c = classById(useHud((s) => s.classId));
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-(image:--lobby-shade)"
      style={tintVars(c.tint)}
    >
      <div className="absolute inset-x-0 bottom-[6%] text-center">
        <p className="gilded animate-title text-[clamp(2.6rem,6.5vw,5.5rem)] leading-none">
          {c.name}
        </p>
        <p className="wide mt-3 animate-rise text-lg text-(--core) [animation-delay:500ms] md:text-2xl">
          {c.epithet}
        </p>
      </div>
    </div>
  );
}
