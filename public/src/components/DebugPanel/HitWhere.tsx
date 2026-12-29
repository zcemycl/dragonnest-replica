import {
  anchorHint,
  anchorName,
  ANCHOR_SHAPES,
  HIT_ANCHORS,
  HIT_SHAPES,
  HIT_TYPES,
  SHAPE_KINDS,
  ZONE_LOOKS,
} from "@/constants";
import { rehang } from "@/game";
import { useDebug } from "@/hooks";
import type { HitPartProps } from "@/types";
import { AreaPart } from "./AreaPart";
import { Choice } from "./Choice";
import { HitFlight } from "./HitFlight";
import { HitKinds } from "./HitKinds";

/** Where a hit strikes: what it comes from and its shape, or for a projectile how it gets there and what it strikes. */
export function HitWhere(props: HitPartProps) {
  const classId = useDebug((s) => s.classId),
    { hit, edit } = props,
    { type, on, shape, fly } = hit,
    { from, anchors } = HIT_TYPES[type];
  return (
    <>
      {type === "projectile" && <HitKinds {...props} />}
      {fly ? (
        <HitFlight {...props} fly={fly} />
      ) : (
        <>
          <Choice
            label={from}
            value={on}
            options={HIT_ANCHORS.filter(([, a]) => anchors.includes(a)).map(
              ([, a]) => [anchorName(classId, a), a] as const,
            )}
            hint={
              type === "physical" || on === "spot"
                ? anchorHint(classId, on)
                : "Level from there, facing ahead."
            }
            onChange={(v) => edit(rehang(hit, v))}
          />
          <AreaPart
            label="Hitbox"
            hit={hit}
            shape={shape}
            kinds={type === "physical" ? SHAPE_KINDS : HIT_SHAPES}
            made={ANCHOR_SHAPES[on]}
            onChange={(s) => s && edit({ shape: s })}
          />
        </>
      )}
      {type !== "physical" && (
        <Choice
          label="Look"
          value={hit.look ?? null}
          options={ZONE_LOOKS}
          onChange={(v) => edit({ look: v ?? undefined })}
        />
      )}
    </>
  );
}
