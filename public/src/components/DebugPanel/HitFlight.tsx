import {
  anchorName,
  FLIGHT_ARC,
  HIT_SHAPES,
  HIT_TYPES,
  NEW_LANDING,
  SHAPE_KINDS,
  SKY,
} from "@/constants";
import { rehang } from "@/game";
import { useDebug } from "@/hooks";
import type { Flight, HitFlightProps } from "@/types";
import { AreaPart } from "./AreaPart";
import { Choice } from "./Choice";
import { HitLanding } from "./HitLanding";
import { HitReach } from "./HitReach";
import { NumSlider } from "./controls";

const LANDINGS = [["None", null], ...HIT_SHAPES] as const;

/** A projectile's way, whether it strikes along it or only where it lands, what stops it, and both its hitboxes. */
export function HitFlight(props: HitFlightProps) {
  const classId = useDebug((s) => s.classId),
    { hit, fly, edit } = props,
    { way, pierce, reach, arc, land } = fly,
    sky = hit.on === "spot",
    set = (patch: Partial<Flight>) => edit({ fly: { ...fly, ...patch } });
  return (
    <>
      <Choice
        label="Leaves"
        value={hit.on}
        options={HIT_TYPES.projectile.anchors.map(
          (a) => [a === "spot" ? "Sky" : anchorName(classId, a), a] as const,
        )}
        onChange={(on) =>
          edit({
            ...rehang(hit, on),
            fly: { ...fly, arc: on === "spot" ? SKY.made : sky ? 0 : arc },
          })
        }
      />
      <HitReach reach={reach} onChange={(v) => set({ reach: v })} />
      <NumSlider
        label={sky ? "Height" : "Arc"}
        value={arc}
        unit="m"
        {...(sky ? SKY : FLIGHT_ARC)}
        onChange={(v) => set({ arc: v })}
      />
      <Choice
        label="Hits"
        value={!!way}
        options={[
          ["Along the way", true],
          ["Only where it lands", false],
        ]}
        hint={
          way
            ? "Its hitbox strikes from the frame it leaves."
            : "Nothing is hit until the frame it lands."
        }
        onChange={(v) =>
          set(
            v
              ? { way: true }
              : {
                  way: undefined,
                  pierce: undefined,
                  land: land ?? { shape: NEW_LANDING },
                },
          )
        }
      />
      {way && (
        <>
          <Choice
            label="Enemies"
            value={!!pierce}
            options={[
              ["Stop it", false],
              ["It penetrates", true],
            ]}
            hint={
              pierce
                ? "Goes on through everyone in its way."
                : "The first one stops it; those behind are safe unless its hitbox reaches them."
            }
            onChange={(v) => set({ pierce: v || undefined })}
          />
          <AreaPart
            label="Hitbox"
            hit={hit}
            shape={hit.shape}
            kinds={SHAPE_KINDS}
            made={NEW_LANDING}
            onChange={(s) => s && edit({ shape: s })}
          />
        </>
      )}
      <AreaPart
        label="Landing area"
        hint={
          way
            ? "Also strikes round where it stops."
            : "Everyone in it is hit when it lands."
        }
        hit={hit}
        shape={land?.shape}
        kinds={way ? LANDINGS : HIT_SHAPES}
        made={NEW_LANDING}
        onChange={(shape) =>
          set({ land: shape ? { ...land, shape } : undefined })
        }
      />
      {land && <HitLanding land={land} onChange={(l) => set({ land: l })} />}
    </>
  );
}
