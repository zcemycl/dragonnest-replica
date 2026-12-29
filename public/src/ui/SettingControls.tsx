import { VOLUME_SLIDERS } from "@/constants";
import { MOUSE_MAX, hud, setMouse, sfx, useHud } from "@/game";
import { GoldButton } from "./bits";

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="mt-3 text-left text-white">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="font-bold tabular-nums">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full cursor-pointer accent-gold"
      />
    </label>
  );
}

export function SoundToggle() {
  const muted = useHud((s) => s.muted);
  return (
    <GoldButton
      quiet
      onClick={() => {
        sfx.setMuted(!muted);
        hud.set({ muted: !muted });
      }}
    >
      {muted ? "Turn sound on" : "Turn sound off"}
    </GoldButton>
  );
}

/** Turn speed and the volumes: the same in the pause menu and the lobby. */
export function SettingSliders() {
  const mouse = useHud((s) => s.mouse),
    volumes = useHud((s) => s.volumes);
  return (
    <>
      <Slider
        label="Turn speed"
        min={1}
        max={MOUSE_MAX}
        value={mouse}
        onChange={setMouse}
      />
      {VOLUME_SLIDERS.map(([kind, label]) => (
        <Slider
          key={kind}
          label={label}
          min={0}
          max={100}
          value={volumes[kind]}
          onChange={(n) => sfx.setVolume(kind, n)}
        />
      ))}
    </>
  );
}
