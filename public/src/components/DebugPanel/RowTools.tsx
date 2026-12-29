import type { RowToolsProps } from "@/types";

export function RowTools({ show, remove }: RowToolsProps) {
  return (
    <>
      <button
        type="button"
        className="text-bone/60 hover:text-gold"
        title="Show this frame"
        onClick={show}
      >
        ◎
      </button>
      {remove && (
        <button
          type="button"
          className="text-bone/60 hover:text-red-400"
          title="Remove"
          onClick={remove}
        >
          ✕
        </button>
      )}
    </>
  );
}
