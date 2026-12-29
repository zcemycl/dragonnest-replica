/** A dimmed screen with its contents in the middle: the menus. */
export const Sheet = ({ children }: { children: React.ReactNode }) => (
  <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-ink/70 p-6">
    <div className="flex animate-rise flex-col items-center gap-7 text-center">
      {children}
    </div>
  </div>
);
