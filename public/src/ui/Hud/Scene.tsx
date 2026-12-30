import { ARENAS, useHud, type Game } from "@/game";
import { Key } from "../bits";
import { Pads } from "../Touch/Pads";
import { Sideways } from "../Touch/Sideways";
import { TopButtons } from "../Touch/TopButtons";

const ROWS: [string[], string][] = [
  [["W", "A", "S", "D"], "Walk"],
  [["Shift"], "Run"],
  [["Mouse"], "Look around"],
  [["Q", "E"], "Turn"],
  [["F"], "Monsters attack"],
  [["[", "]"], "Turn speed"],
  [["Esc"], "Menu"],
];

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
    hurt = useHud((s) => s.hurt),
    touch = useHud((s) => s.touch);
  if (touch)
    return (
      <div className="pointer-events-none absolute inset-0">
        <Pads game={game} />
        <Flash hurt={hurt} />
        <TopButtons game={game} />
        <button
          type="button"
          aria-pressed={attack}
          onClick={() => game.toggleSceneAttack()}
          className="pointer-events-auto absolute top-2 left-2 h-10 rounded-lg border border-white/30 bg-ink/60 px-3 text-sm font-semibold text-white"
        >
          Attacks: {attack ? "on" : "off"}
        </button>
        <Sideways />
      </div>
    );
  return (
    <>
      <Flash hurt={hurt} />
      <p className="absolute top-5 left-5 bg-ink/55 px-4 py-2 text-sm font-semibold text-bone">
        Scene preview · {ARENAS[arena].name} · Attacks {attack ? "on" : "off"}
      </p>
      <dl className="absolute top-5 right-5 hidden grid-cols-[auto_auto] gap-x-3 gap-y-1.5 bg-ink/55 p-4 text-sm md:grid">
        {ROWS.map(([keys, does]) => (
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
