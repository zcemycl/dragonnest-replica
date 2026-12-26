import { useEffect, useState } from "react";
import type { WindowId } from "@/types";

/** A debug window's height on screen as it changes (0 until measured, or with no id). */
export function useHeightOf(id: WindowId | undefined) {
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = id
      ? document.querySelector<HTMLElement>(`[data-window="${id}"]`)
      : null;
    if (!el) return;
    const watch = new ResizeObserver(() => setH(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, [id]);
  return h;
}
