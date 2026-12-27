import {
  ARENAS,
  MOUSE_MAX,
  hud,
  setMouse,
  sfx,
  useHud,
  type Game,
} from "@/game";
import { GoldButton, clock } from "./bits";

const Sheet = ({ children }: { children: React.ReactNode }) => (
  <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-ink/70 p-6">
    <div className="flex animate-rise flex-col items-center gap-7 text-center">
      {children}
    </div>
  </div>
);

export function Pause({ game }: { game: Game }) {
  const muted = useHud((s) => s.muted),
    mouse = useHud((s) => s.mouse),
    practice = useHud((s) => s.practice);
  return (
    <Sheet>
      <h2 className="gilded text-5xl md:text-7xl">Paused</h2>
      <div className="flex flex-col gap-3">
        <GoldButton autoFocus onClick={() => game.setPaused(false)}>
          {practice ? "Back to the preview" : "Keep fighting"}
        </GoldButton>
        <GoldButton
          quiet
          onClick={() => {
            sfx.setMuted(!muted);
            hud.set({ muted: !muted });
          }}
        >
          {muted ? "Turn sound on" : "Turn sound off"}
        </GoldButton>
        <GoldButton quiet onClick={() => game.toSelect()}>
          Choose another class
        </GoldButton>
        <label className="mt-3 text-left text-white">
          <span className="flex justify-between">
            <span>Turn speed</span>
            <span className="font-bold tabular-nums">{mouse}</span>
          </span>
          <input
            type="range"
            min={1}
            max={MOUSE_MAX}
            value={mouse}
            onChange={(e) => setMouse(Number(e.target.value))}
            className="mt-2 w-full cursor-pointer accent-gold"
          />
        </label>
      </div>
    </Sheet>
  );
}

export function Results({ game, won }: { game: Game; won: boolean }) {
  const s = useHud((x) => x),
    next = (s.arena + 1) % ARENAS.length;
  const rows = [
    ["Time", clock(s.time)],
    ["Foes felled", s.kills],
    ["Best combo", s.bestCombo],
    ["Damage", s.damage.toLocaleString()],
  ];
  return (
    <Sheet>
      <div>
        <h2 className="gilded text-5xl md:text-8xl">
          {won ? "Cleared" : "Fallen"}
        </h2>
        <p className="mt-2 text-lg text-white">
          {won
            ? `${ARENAS[s.arena].boss} is down.`
            : `You reached wave ${s.wave} of ${s.waves}.`}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-12 gap-y-5 md:grid-cols-4">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dd className="text-3xl font-bold text-white tabular-nums">{v}</dd>
            <dt className="text-sm text-bone/80">{k}</dt>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-center gap-3">
        {won ? (
          <GoldButton
            autoFocus
            onClick={() =>
              game.begin(
                s.classId,
                ARENAS.length > 1 ? next : s.arena,
                s.level + 1,
              )
            }
          >
            {ARENAS.length > 1 ? `On to ${ARENAS[next].name}` : "Fight again"}
          </GoldButton>
        ) : (
          <GoldButton
            autoFocus
            onClick={() => game.begin(s.classId, s.arena, s.level)}
          >
            Try again
          </GoldButton>
        )}
        <GoldButton quiet onClick={() => game.toSelect()}>
          Choose another class
        </GoldButton>
      </div>
    </Sheet>
  );
}
