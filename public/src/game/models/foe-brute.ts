import type { ArenaDef } from "../types";
import type { FoeKind } from "./foe-profiles";
import { ball, box, cone, cyl, half, join, part, pill } from "./part";
import type { RigSpec } from "./types";

export function bruteSpec(kind: FoeKind, foe: ArenaDef["foe"]): RigSpec {
  const { skin, cloth, accent } = foe,
    bone = 0xe6dcc0,
    iron = 0x77787e,
    eye = 0xffd23a;
  const boss = kind === "boss";
  const arm = () =>
    join([
      part(pill(0.15, 0.3), skin, { p: [0, -0.18, 0] }),
      part(pill(0.17, 0.2), skin, { p: [0, -0.48, 0.03] }),
      part(cyl(0.2, 0.18, 0.24, 10), boss ? iron : accent, {
        p: [0, -0.48, 0.03],
      }),
      part(ball(0.19), skin, { p: [0, -0.74, 0.04] }),
      ...(boss
        ? [0, 1, 2].map((i) =>
            part(cone(0.06, 0.24, 5), bone, {
              p: [0, -0.4 - i * 0.07, -0.17],
              r: [-1.7, 0, 0],
            }),
          )
        : []),
    ]);
  const leg = () =>
    join([
      part(pill(0.17, 0.14), accent, { p: [0, -0.14, 0] }),
      part(ball(0.2), skin, { p: [0, -0.36, 0.06], s: [0.95, 0.55, 1.35] }),
    ]);
  const head = [
    part(ball(0.28), skin, { p: [0, 0.14, 0.08], s: [1.05, 0.95, 1.05] }),
    part(box(0.4, 0.18, 0.26), skin, { p: [0, 0, 0.22] }),
    part(box(0.36, 0.07, 0.1), accent, { p: [0, 0.24, 0.32], r: [0.35, 0, 0] }),
  ];
  for (const s of [-1, 1]) {
    head.push(
      part(ball(0.045, 8, 6), boss ? 0xff5a20 : eye, {
        p: [s * 0.13, 0.18, 0.35],
      }),
      part(cone(0.05, 0.22, 6), bone, {
        p: [s * 0.15, 0.14, 0.34],
        r: [0.25, 0, s * -0.15],
      }),
    );
    const n = boss ? 5 : 3; // curved horns, one cone per segment
    for (let i = 0; i < n; i++) {
      const a = i * 0.36;
      head.push(
        part(
          cyl(0.085 - (i + 1) * (0.075 / n), 0.095 - i * (0.075 / n), 0.19, 7),
          i % 2 ? 0xcabf9e : bone,
          {
            p: [
              s * (0.24 + Math.sin(a + 0.6) * 0.3),
              0.27 + (1 - Math.cos(a)) * 0.34 + i * 0.05,
              -0.02,
            ],
            r: [0, 0, -s * (1.25 - a)],
          },
        ),
      );
    }
  }
  const torso = [
    part(ball(0.48), skin, { p: [0, 0.42, 0], s: [1.15, 1, 0.9] }),
    part(ball(0.4), skin, { p: [0, 0.12, 0.06], s: [1.05, 0.85, 0.98] }),
    part(cyl(0.43, 0.46, 0.15, 14), accent, { p: [0, 0.0, 0] }),
    part(box(0.4, 0.46, 0.05), cloth, { p: [0, -0.22, 0.4], r: [-0.1, 0, 0] }),
    part(box(0.46, 0.46, 0.05), cloth, {
      p: [0, -0.22, -0.38],
      r: [0.1, 0, 0],
    }),
  ];
  for (let i = 0; i < 13; i++) {
    const a = -1.9 + (i / 12) * 3.8;
    torso.push(
      part(cone(0.13, boss ? 0.5 : 0.32, 5), cloth, {
        p: [Math.sin(a) * 0.42, 0.72, -Math.cos(a) * 0.3 - 0.02],
        r: [-Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1],
      }),
    );
  }
  if (boss)
    for (const s of [-1, 1])
      torso.push(
        part(half(0.27), iron, { p: [s * 0.56, 0.6, 0], r: [0, 0, -s * 0.5] }),
        ...[0, 1, 2].map((i) =>
          part(cone(0.07, 0.34, 5), bone, {
            p: [s * (0.56 + i * 0.11 - 0.04), 0.9 - i * 0.1, (i - 1) * 0.1],
            r: [0, 0, -s * (0.2 + i * 0.35)],
          }),
        ),
      );
  return {
    dims: {
      hip: 0.46,
      torso: 0.78,
      shoulder: 0.62,
      arm: 0.74,
      leg: 0.46,
      legGap: 0.24,
    },
    scale: boss ? 2.7 : 1.45,
    outline: boss,
    torso: join(torso),
    head: join(head),
    armL: arm(),
    armR: arm(),
    legL: leg(),
    legR: leg(),
    weapon: join([
      part(cyl(0.05, 0.06, 1), 0x4a3424, { p: [0, 0.2, 0] }),
      part(cyl(0.24, 0.13, 0.75, 8), boss ? iron : 0x6a4c30, {
        p: [0, 0.85, 0],
      }),
      ...Array.from({ length: 10 }, (_, i) =>
        part(cone(0.05, 0.2, 5), bone, {
          p: [
            Math.sin(i * 2.4) * 0.22,
            0.6 + i * 0.06,
            Math.cos(i * 2.4) * 0.22,
          ],
          r: [Math.cos(i * 2.4) * 1.57, 0, -Math.sin(i * 2.4) * 1.57],
        }),
      ),
    ]),
  };
}
