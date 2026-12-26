import { IFRAME } from "@/constants";
import { debug, iframesOf, secondsOf, setIFrames } from "@/game";
import { useDebug, useDebugPanel, usePlayhead } from "@/hooks";
import type { MoveKeyProps, Span } from "@/types";
import { NumSlider } from "./controls";
import { RowTools } from "./RowTools";

/** The move's i-frames, a line each; open, when they start and end. */
export function IFrameRows({ moveKey }: MoveKeyProps) {
  const spans = useDebug(() => iframesOf(moveKey)),
    focus = useDebug((s) => s.focus),
    { game } = useDebugPanel(),
    { n } = usePlayhead(moveKey);
  useDebug((s) => s.made[moveKey]); // known once the move has played
  const put = (i: number, span: Span) => {
    setIFrames(
      moveKey,
      spans.map((s, j) => (j === i ? span : s)),
    );
  };
  const remove = (i: number) => {
    setIFrames(
      moveKey,
      spans.filter((_, j) => j !== i),
    );
    debug.set({ focus: null });
  };
  return spans.map((span, i) => {
    const { f, to } = span,
      id = `iframe:${i}`,
      open = focus === id;
    return (
      <div
        key={i}
        className={`border-l-4 outline ${open ? "bg-white/10 outline-white/50" : "bg-white/5 outline-white/15"}`}
        style={{ borderColor: IFRAME.css }}
      >
        <div className="flex items-center gap-2 px-2 py-1">
          <button
            type="button"
            className="flex-1 text-left hover:text-gold"
            onClick={() => debug.set({ focus: open ? null : id })}
          >
            <b style={{ color: IFRAME.css }}>{IFRAME.name}</b> · frame {f}-{to}{" "}
            · {secondsOf(moveKey, span).toFixed(2)} s · nothing can hit you
          </button>
          <RowTools
            show={() => game.debugTools.scrub(f / n)}
            remove={() => remove(i)}
          />
        </div>
        {open && (
          <div className="flex flex-col gap-1.5 px-2 pb-2">
            <NumSlider
              label="From"
              value={f}
              min={0}
              max={n - 1}
              step={1}
              onChange={(v) => put(i, { f: v, to: Math.max(to, v + 1) })}
            />
            <NumSlider
              label="Until"
              value={to}
              min={1}
              max={n}
              step={1}
              onChange={(v) => put(i, { f: Math.min(f, v - 1), to: v })}
            />
          </div>
        )}
      </div>
    );
  });
}
