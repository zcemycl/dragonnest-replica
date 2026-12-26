import { HIT_EFFECTS, HIT_TYPES, HIT_TYPE_LIST } from "@/constants";
import { debug, hitsOf, retype, setHits } from "@/game";
import { useDebug, useDebugPanel, usePlayhead } from "@/hooks";
import type { Hit, HitRowProps } from "@/types";
import { Choice } from "./Choice";
import { HitDoes } from "./HitDoes";
import { HitWhen } from "./HitWhen";
import { HitWhere } from "./HitWhere";

const ON: Record<Hit["on"], string> = {
  right: "mace",
  left: "shield",
  body: "body",
  spot: "landing spot",
};
const TYPES = HIT_TYPE_LIST.map((t) => [HIT_TYPES[t].name, t] as const);
/** What strikes, in a word. */
const source = ({ type, on, shape, fly }: Hit) => {
  if (type === "physical") return ON[on];
  if (!fly) return shape.kind === "floor" ? "floor area" : "area";
  const way = fly.pierce ? "penetrates" : "stops at the first";
  return fly.way ? `${way}${fly.land ? " + area" : ""}` : "lands on an area";
};

/** One hit in a line; open, everything about it: its type, where, when and what it does. */
export function HitRow({ moveKey, index, hit }: HitRowProps) {
  const { game } = useDebugPanel(),
    { n } = usePlayhead(moveKey),
    id = `hit:${index}`,
    open = useDebug((s) => s.focus === id),
    { f, to = f, tick, type } = hit,
    { css, hint } = HIT_TYPES[type];
  const put = (to: (h: Hit) => Hit) =>
    setHits(
      moveKey,
      hitsOf(moveKey).map((h, j) => (j === index ? to(h) : h)),
    );
  const edit = (patch: Partial<Hit>) => put((h) => ({ ...h, ...patch }));
  const remove = () => {
    setHits(
      moveKey,
      hitsOf(moveKey).filter((_, j) => j !== index),
    );
    debug.set({ focus: null });
  };
  const part = { moveKey, index, hit, n, edit };
  return (
    <div
      className={`border-l-4 outline ${open ? "bg-white/10 outline-white/50" : "bg-white/5 outline-white/15"}`}
      style={{ borderColor: css }}
    >
      <div className="flex items-center gap-2 px-2 py-1">
        <button
          type="button"
          className="flex-1 text-left hover:text-gold"
          onClick={() => debug.set({ focus: open ? null : id })}
        >
          <b style={{ color: css }}>
            {index + 1} {HIT_TYPES[type].name}
          </b>{" "}
          · frame {f}
          {to > f && (hit.fly ? ` → ${to}` : `-${to}`)} · {hit.dmg} dmg
          {tick && ` every ${tick.every}s for ${tick.secs}s`} ·{" "}
          {hit.carry !== undefined && "carry, "}
          {HIT_EFFECTS[hit.effect].name.toLowerCase()} · {source(hit)}
        </button>
        <button
          type="button"
          className="text-bone/60 hover:text-gold"
          title="Show this frame"
          onClick={() => game.debugTools.scrub(f / n)}
        >
          ◎
        </button>
        <button
          type="button"
          className="text-bone/60 hover:text-red-400"
          title="Remove"
          onClick={remove}
        >
          ✕
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-1.5 px-2 pb-2">
          <Choice
            label="Type"
            value={type}
            options={TYPES}
            hint={hint}
            onChange={(t) => put((h) => retype(moveKey, h, t))}
          />
          <HitWhere {...part} />
          <hr className="border-bone/15" />
          <HitWhen {...part} />
          <hr className="border-bone/15" />
          <HitDoes {...part} />
        </div>
      )}
    </div>
  );
}
