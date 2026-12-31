import { useEffect, useRef, useState } from "react";
import { Game, loadRequired, sfx, useHud } from "@/game";
import { ClassSelect, Fps, Hud, LoadBar, Pause, Results } from "@/ui";

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [shown, setShown] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState<"webgl" | "files" | null>(null);
  const phase = useHud((s) => s.phase),
    paused = useHud((s) => s.paused),
    load = useHud((s) => s.load);
  const gated = !shown || phase === "splash";

  useEffect(() => {
    sfx.lobby(phase === "select" || phase === "splash");
  }, [phase]);

  useEffect(() => {
    const arm = () => sfx.unlock();
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, []);

  useEffect(() => {
    let g: Game | undefined,
      gone = false;
    void (async () => {
      try {
        await loadRequired((n) => {
          if (!gone) setProgress(n);
        });
      } catch (e) {
        console.error(e);
        if (!gone) setFailed("files");
        return;
      }
      if (gone) return;
      try {
        g = new Game(canvas.current!, overlay.current!);
        await g.whenLobbyReady();
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      } catch (e) {
        console.error(e);
        setFailed("webgl");
        return;
      }
      if (gone) {
        g.dispose();
        return;
      }
      setProgress(1);
      setGame(g);
      setShown(true);
      if (import.meta.env.DEV) (window as unknown as { game: Game }).game = g;
    })();
    return () => {
      gone = true;
      g?.dispose();
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden font-sans">
      <canvas
        ref={canvas}
        className={`absolute inset-0 h-full w-full ${gated ? "invisible" : ""}`}
      />
      <canvas
        ref={overlay}
        className={`pointer-events-none absolute inset-0 h-full w-full ${gated ? "invisible" : ""}`}
      />
      {gated && !failed && <LoadBar value={shown ? load : progress} />}
      {failed && (
        <p className="absolute inset-0 z-20 grid place-items-center bg-ink p-8 text-center text-lg">
          {failed === "webgl"
            ? "This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload."
            : "The game files didn’t load. Check your connection, then reload."}
        </p>
      )}
      {shown && game && phase === "select" && <ClassSelect game={game} />}
      {shown && game && phase === "play" && <Hud game={game} />}
      {shown && game && phase === "play" && paused && <Pause game={game} />}
      {shown && game && (phase === "clear" || phase === "defeat") && (
        <Results game={game} won={phase === "clear"} />
      )}
      <Fps />
    </main>
  );
}
