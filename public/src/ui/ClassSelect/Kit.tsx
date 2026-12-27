import { barRows, classById, useHud } from "@/game";
import { BAR_LABELS } from "@/constants";
import { Key, SkillIcon, css } from "../bits";

export function Kit() {
  const id = useHud((s) => s.classId),
    picked = useHud((s) => s.picked),
    c = classById(id),
    more = Math.max(0, c.skills.length - 5),
    touch = useHud((s) => s.touch);
  // Long kits show their first five and a count; the bar in the arena has them all.
  const skills = [
    ...barRows(c)
      .flatMap((row) =>
        row.map((i, at) => ({ s: c.skills[i], key: BAR_LABELS[at] })),
      )
      .slice(0, 5),
    ...(c.awakening ? [{ s: c.awakening, key: "R" }] : []),
  ];
  if (!picked) return null;
  return (
    <section
      key={id}
      className="pointer-events-auto hidden animate-rise [@media(max-height:500px)]:!hidden max-h-full min-h-0 flex-col justify-center gap-4 self-center overflow-hidden [@media(max-height:799px)]:gap-2 md:flex md:w-64 md:justify-self-end lg:col-start-2"
    >
      <p className="text-sm leading-relaxed text-bone/85 [@media(max-height:699px)]:hidden">
        {c.blurb}
      </p>
      <ul className="flex flex-col gap-3 [@media(max-height:799px)]:gap-1">
        {skills.map(({ s, key }) => (
          <li
            key={s.name}
            title={s.desc}
            className="grid grid-cols-[2.5rem_1fr] items-center gap-3"
          >
            <span
              className="grid size-10 place-items-center rounded-full border bg-ink/60"
              style={{
                borderColor: css(s.tint[1]),
                color: css(s.tint[0]),
                boxShadow: `inset 0 0 12px ${css(s.tint[2])}`,
              }}
            >
              <SkillIcon kind={s.steps[0].kind} className="size-5" />
            </span>
            <span>
              <span className="flex items-center gap-2 font-semibold text-white">
                <Key>{key}</Key>
                {s.name}
              </span>
              <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-bone/70 [@media(max-height:899px)]:hidden">
                {s.desc}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className="text-sm text-bone/60">
          +{more} more skills on the bar{touch ? "" : " (Z switches rows)"}
        </p>
      )}
    </section>
  );
}
