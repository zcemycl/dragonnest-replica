import { useEffect } from "react";
import { GoldButton, Sheet } from "../bits";
import { SettingSliders, SoundToggle } from "../SettingControls";

/** The lobby's settings, over the camp: Done or Esc closes them. */
export function Settings({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.code === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="pointer-events-auto absolute inset-0 z-10">
      <Sheet>
        <h2 className="gilded text-4xl md:text-6xl">Settings</h2>
        <div className="flex flex-col gap-3">
          <SettingSliders />
          <SoundToggle />
          <GoldButton autoFocus onClick={onClose}>
            Done
          </GoldButton>
        </div>
      </Sheet>
    </div>
  );
}
