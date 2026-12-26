import { AIR_FRAMES, CLIP_FPS, NEW_TICK, TICK_FIELDS } from "@/constants";
import { hitAt } from "@/game";
import type { HitPartProps, Reach } from "@/types";
import { Choice } from "./Choice";
import { NumSlider } from "./controls";

/** How fast it flies to land that far off in so many frames (m/s). */
const speeds = (reach: Reach, frames: number) =>
  (typeof reach === "number" ? [reach] : reach)
    .map((m) => ((m * CLIP_FPS) / frames).toFixed(0))
    .join("-");

/** When a hit strikes, or is thrown: once, or every so often for a while. */
export function HitWhen({ moveKey, hit, n, edit }: HitPartProps) {
  const { f, to = f, tick, fly, type, on } = hit;
  return (
    <>
      <NumSlider
        label={fly ? "Leaves at" : "Frame"}
        value={f}
        min={0}
        max={n}
        step={1}
        onChange={(v) => edit(hitAt(moveKey, hit, v))}
      />
      {fly && (
        <>
          <NumSlider
            label="Lands at"
            value={to}
            min={f + AIR_FRAMES.min}
            max={f + AIR_FRAMES.max}
            step={1}
            onChange={(v) => edit({ to: v })}
          />
          <div className="text-[10px] text-bone/45">
            {(to - f) / CLIP_FPS < 0.1
              ? "All but at once"
              : `${((to - f) / CLIP_FPS).toFixed(2)} s in the air`}
            {on !== "spot" && ` · ${speeds(fly.reach, to - f)} m/s`}
            {to > n && ` · lands after the move ends (${n})`}
          </div>
        </>
      )}
      <Choice
        label={fly ? "Thrown" : "Strikes"}
        value={!!tick}
        options={[
          ["Once", false],
          ["Repeats", true],
        ]}
        hint={tick && fly ? "Throws another each time." : undefined}
        onChange={(again) =>
          edit({
            to: fly ? to : undefined,
            carry: undefined,
            inside: undefined,
            // only a spell stays behind by itself
            tick: again
              ? { ...NEW_TICK, moves: type !== "magic" || undefined }
              : undefined,
          })
        }
      />
      {tick ? (
        <>
          {TICK_FIELDS.map(({ key, label, range }) => (
            <NumSlider
              key={key}
              label={label}
              value={tick[key]}
              unit="s"
              {...range}
              onChange={(v) => edit({ tick: { ...tick, [key]: v } })}
            />
          ))}
          {type !== "physical" && !fly && (
            <Choice
              label="Area"
              value={!!tick.moves}
              options={[
                ["Stays there", false],
                ["Moves with you", true],
              ]}
              onChange={(moves) =>
                edit({
                  tick: { ...tick, moves: moves || undefined },
                  carry: moves ? hit.carry : undefined,
                })
              }
            />
          )}
        </>
      ) : (
        !fly && (
          <NumSlider
            label="Until"
            value={to}
            min={f}
            max={n}
            step={1}
            onChange={(v) =>
              edit({
                to: v > f ? v : undefined,
                carry:
                  hit.carry === undefined ? undefined : Math.max(hit.carry, v),
              })
            }
          />
        )
      )}
    </>
  );
}
