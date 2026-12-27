import { type Game } from "@/game";
import { Actions } from "./Actions";
import { Pads } from "./Pads";
import { Sideways } from "./Sideways";
import { Strip } from "./Strip";
import { TopButtons } from "./TopButtons";

/** Safe-area insets (notches, home bar) as the edges of the controls' box. */
const SAFE: React.CSSProperties = {
  top: "env(safe-area-inset-top, 0px)",
  right: "env(safe-area-inset-right, 0px)",
  bottom: "env(safe-area-inset-bottom, 0px)",
  left: "env(safe-area-inset-left, 0px)",
};

export function TouchControls({ game }: { game: Game }) {
  return (
    <div className="pointer-events-none absolute" style={SAFE}>
      <Pads game={game} />
      <Strip game={game} />
      <Actions game={game} />
      <TopButtons game={game} />
      <Sideways />
    </div>
  );
}
