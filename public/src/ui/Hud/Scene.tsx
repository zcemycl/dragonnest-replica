import { ARENAS, useHud, type Game } from "@/game";
import { Key } from "../bits";
import { Pads } from "../Touch/Pads";
import { Sideways } from "../Touch/Sideways";
import { TopButtons } from "../Touch/TopButtons";

const WALK: [string[], string][] = [
  [["W", "A", "S", "D"], "Walk"],
  [["Shift"], "Run"],
  [["Mouse"], "Look around"],
  [["Q", "E"], "Turn"],
  [["V"], "1st / 3rd person"],
  [["M"], "X-ray view"],
  [["C"], "Map removal on / off"],
  [["F"], "Monsters attack"],
  [["[", "]"], "Turn speed"],
  [["Esc"], "Menu"],
];

const MAP: [string[], string][] = [
  [["Click"], "Place (view or side map)"],
  [["Drag"], "Pan"],
  [["Right drag"], "Orbit and tilt"],
  [["Scroll"], "Zoom"],
  [["W", "A", "S", "D"], "Walk"],
  [["Q", "E"], "Turn"],
  [["V"], "1st / 3rd person"],
  [["C"], "Removal on / off"],
  [["M"], "Back to walking"],
  [["Esc"], "Menu"],
];

const BUTTON =
  "pointer-events-auto h-10 rounded-lg border border-white/30 bg-ink/60 px-3 text-sm font-semibold text-white";

/** The red edge of a blow. */
const Flash = ({ hurt }: { hurt: number }) =>
  hurt > 0 && (
    <div
      key={hurt}
      className="absolute inset-0 animate-hurt shadow-[inset_0_0_140px_30px_rgb(200_0_20/0.8)]"
    />
  );

/** The scene preview's screen: where you are and how to move, nothing of the fight. */
export function SceneHud({ game }: { game: Game }) {
  const arena = useHud((s) => s.arena),
    attack = useHud((s) => s.sceneAttack),
    third = useHud((s) => s.sceneThird),
    map = useHud((s) => s.sceneMap),
    cull = useHud((s) => s.sceneCull),
    hurt = useHud((s) => s.hurt),
    touch = useHud((s) => s.touch);
  // clickable on a touch screen, and on the map, where the pointer is free
  const buttons = (touch || map) && (
    <div className="absolute top-2 left-2 flex gap-2">
      <button
        type="button"
        className={BUTTON}
        onClick={() => game.toggleSceneMap()}
      >
        {map ? "Walk" : "X-ray"}
      </button>
      <button
        type="button"
        className={BUTTON}
        onClick={() => game.toggleSceneView()}
      >
        {third ? "3rd person" : "1st person"}
      </button>
      <button
        type="button"
        aria-pressed={attack}
        className={BUTTON}
        onClick={() => game.toggleSceneAttack()}
      >
        Attacks: {attack ? "on" : "off"}
      </button>
      {map && (
        <button
          type="button"
          aria-pressed={cull}
          className={BUTTON}
          onClick={() => game.toggleSceneCull()}
        >
          Removal: {cull ? "on" : "off"}
        </button>
      )}
    </div>
  );
  if (touch)
    return (
      <div className="pointer-events-none absolute inset-0">
        {!map && <Pads game={game} />}
        <Flash hurt={hurt} />
        <TopButtons game={game} />
        {buttons}
        <Sideways />
      </div>
    );
  return (
    <>
      <Flash hurt={hurt} />
      {buttons || (
        <p className="absolute top-5 left-5 bg-ink/55 px-4 py-2 text-sm font-semibold text-bone">
          Scene preview · {ARENAS[arena].name} · {third ? "3rd" : "1st"} person
          · Attacks {attack ? "on" : "off"} · Removal {cull ? "on" : "off"}
        </p>
      )}
      <dl
        className={`absolute hidden grid-cols-[auto_auto] gap-x-3 gap-y-1.5 bg-ink/55 p-4 text-sm md:grid ${map ? "top-14 left-2" : "top-5 right-5"}`}
      >
        {(map ? MAP : WALK).map(([keys, does]) => (
          <div key={does} className="contents">
            <dt className="flex justify-end gap-1">
              {keys.map((k) => (
                <Key key={k}>{k}</Key>
              ))}
            </dt>
            <dd className="text-white">{does}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
