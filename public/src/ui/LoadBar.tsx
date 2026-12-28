/** Full-screen gate: the scene stays hidden until every required asset is in. */
export function LoadBar({ value }: { value: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-ink">
      <div className="w-[min(22rem,72vw)]">
        <p className="font-title text-center text-2xl text-gold">
          Awakening Arena
        </p>
        <div
          className="relative mt-5 h-3 overflow-hidden border border-gold/50 bg-ink"
          role="progressbar"
          aria-label="Loading"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <span
            className="absolute inset-y-0 left-0 bg-linear-to-b from-[#ffe6a6] to-gold transition-[width] duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
