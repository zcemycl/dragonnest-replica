import { DebugPanel } from "@/components";
import { useHud, type Game } from "@/game";
import { useDebug } from "@/hooks";
import { TouchControls } from "../Touch";
import { Controls, Preview } from "./Controls";
import { DebugBar } from "./DebugBar";
import { SceneHud } from "./Scene";
import { Skills } from "./Skills";
import { Boss, Combo, MouseSpeed, Notice, Wave } from "./Status";
import { Vitals } from "./Vitals";

export function Hud({ game }: { game: Game }) {
  const hurt = useHud((s) => s.hurt),
    practice = useHud((s) => s.practice),
    debugMode = useHud((s) => s.debug),
    windows = useDebug((s) => s.open) && debugMode, // the debug windows take the key list's corner
    touch = useHud((s) => s.touch),
    scene = useHud((s) => s.scene);
  if (scene)
    return (
      <div className="pointer-events-none absolute inset-0">
        <SceneHud game={game} />
        <Notice />
        <MouseSpeed />
      </div>
    );
  return (
    <div className="pointer-events-none absolute inset-0">
      {hurt > 0 && (
        <div
          key={hurt}
          className="absolute inset-0 animate-hurt shadow-[inset_0_0_140px_30px_rgb(200_0_20/0.8)]"
        />
      )}
      {touch && <TouchControls game={game} />}
      {practice ? (
        !touch && <Preview />
      ) : (
        <>
          <Wave />
          <Boss />
          <Combo />
          {!touch && !windows && <Controls />}
        </>
      )}
      <Notice />
      <MouseSpeed />
      {debugMode && !windows && <DebugBar game={game} />}
      {debugMode && <DebugPanel game={game} />}
      {touch ? (
        <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] origin-top-left scale-85">
          <Vitals />
        </div>
      ) : (
        <>
          <div className="absolute bottom-24 left-4 md:bottom-28 md:left-8">
            <Vitals />
          </div>
          <div className="absolute inset-x-0 bottom-3 flex justify-center md:bottom-4">
            <Skills game={game} />
          </div>
        </>
      )}
    </div>
  );
}
