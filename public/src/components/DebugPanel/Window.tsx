import type { PointerEvent } from "react";
import { useWindowDrag } from "@/hooks";
import type { DebugWindowProps } from "@/types";

const stay = (e: PointerEvent) => e.stopPropagation();

/** A floating debug window: drag it by its title bar, fold it down to the bar. */
export function DebugWindow({
  id,
  title,
  w,
  extra,
  children,
}: DebugWindowProps) {
  const { left, top, ready, shut, grab, fold } = useWindowDrag(id, w);
  return (
    <section
      data-window={id}
      className="pointer-events-auto absolute z-50 flex flex-col bg-ink/85 text-xs text-bone shadow-lg"
      style={{
        left,
        top,
        width: w,
        maxHeight: `calc(100% - ${top + 8}px)`,
        visibility: ready ? "visible" : "hidden",
      }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <header
        className="flex cursor-move touch-none items-center gap-2 border-b border-bone/15 px-3 py-1.5 select-none"
        onPointerDown={grab}
      >
        <strong className="text-sm text-gold">{title}</strong>
        <span className="flex min-w-0 items-center gap-2" onPointerDown={stay}>
          {extra}
        </span>
        <button
          type="button"
          className="ml-auto px-1 text-bone/60 hover:text-gold"
          title={shut ? "Open" : "Fold"}
          onPointerDown={stay}
          onClick={fold}
        >
          {shut ? "▢" : "—"}
        </button>
      </header>
      {!shut && (
        <div className="flex flex-col gap-2 overflow-x-hidden overflow-y-auto p-3">
          {children}
        </div>
      )}
    </section>
  );
}
