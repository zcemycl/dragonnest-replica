import { useEffect, useRef, useState } from "react";
import { Game, loadVfx, sfx, useHud } from "@/game";
import { ClassSelect, Hud, Pause, Results, Splash } from "@/ui";

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [failed, setFailed] = useState<"webgl" | "files" | null>(null);
  const phase = useHud((s) => s.phase),
    paused = useHud((s) => s.paused);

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
        await loadVfx();
      } catch (e) {
        console.error(e);
        if (!gone) setFailed("files");
        return;
      }
      if (gone) return;
      try {
        g = new Game(canvas.current!, overlay.current!);
      } catch (e) {
        console.error(e);
        setFailed("webgl");
        return;
      }
      setGame(g);
      if (import.meta.env.DEV) (window as unknown as { game: Game }).game = g;
    })();
    return () => {
      gone = true;
      g?.dispose();
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden font-sans">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <canvas
        ref={overlay}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {!game && !failed && (
        <p className="absolute inset-0 grid place-items-center text-sm text-white/60">
          Loading effects…
        </p>
      )}
      {failed && (
        <p className="absolute inset-0 grid place-items-center p-8 text-center text-lg">
          {failed === "webgl"
            ? "This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload."
            : "The effects files didn’t load. Check your connection, then reload."}
        </p>
      )}
      {game && phase === "select" && <ClassSelect game={game} />}
      {game && phase === "splash" && <Splash />}
      {game && phase === "play" && <Hud game={game} />}
      {game && phase === "play" && paused && <Pause game={game} />}
      {game && (phase === "clear" || phase === "defeat") && (
        <Results game={game} won={phase === "clear"} />
      )}
    </main>
  );
}
