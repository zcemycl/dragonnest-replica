import { useEffect, useState } from "react";

/** Held sideways the arena shows more: a hint for the first seconds when the phone is upright. */
export function Sideways() {
  const [show, setShow] = useState(
    () => matchMedia("(orientation: portrait)").matches,
  );
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 6000);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <p className="absolute inset-x-0 top-16 mx-auto w-fit animate-rise rounded-full bg-ink/70 px-4 py-1.5 text-sm text-white">
      Turn your phone sideways for a wider view
    </p>
  );
}
