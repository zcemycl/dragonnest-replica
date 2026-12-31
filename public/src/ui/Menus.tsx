import { ARENAS, useHud, type Game } from "@/game";
import { GoldButton, Sheet, clock } from "./bits";
import { SettingSliders, SoundToggle } from "./SettingControls";

export function Pause({ game }: { game: Game }) {
  const practice = useHud((s) => s.practice),
    scene = useHud((s) => s.scene),
    attack = useHud((s) => s.sceneAttack);
  return (
    <Sheet>
      <h2 className="gilded text-5xl md:text-7xl">Paused</h2>
      <div className="flex flex-col gap-3">
        <GoldButton autoFocus onClick={() => game.setPaused(false)}>
          {practice || scene ? "Back to the preview" : "Keep fighting"}
        </GoldButton>
        {scene && (
          <GoldButton
            quiet
            aria-pressed={attack}
            onClick={() => game.toggleSceneAttack()}
          >
            Monsters attack: {attack ? "on" : "off"}
          </GoldButton>
        )}
        <SoundToggle />
        <GoldButton quiet onClick={() => game.toSelect()}>
          {scene ? "Back to the lobby" : "Choose another class"}
        </GoldButton>
        <SettingSliders />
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
