import type { ArenaDef } from "../types";
import type { FoeKind } from "./foe-profiles";
import { ball, blade, box, cone, cyl, half, join, part, pill } from "./part";
import type { RigSpec } from "./types";

export function goblinSpec(kind: FoeKind, foe: ArenaDef["foe"]): RigSpec {
  const { skin, cloth, accent } = foe,
    bone = 0xe6dcc0,
    iron = 0x77787e,
    eye = 0xffd23a;
  if (kind === "grunt" || kind === "thrower") {
    const arm = () =>
      join([
        part(pill(0.065, 0.26), skin, { p: [0, -0.16, 0] }),
        part(cyl(0.085, 0.075, 0.13), accent, { p: [0, -0.22, 0] }),
        part(ball(0.09), skin, { p: [0, -0.38, 0] }),
      ]);
    const leg = () =>
      join([
        part(pill(0.085, 0.16), accent, { p: [0, -0.12, 0] }),
        part(ball(0.12), skin, { p: [0, -0.32, 0.05], s: [0.9, 0.5, 1.4] }),
      ]);
    const head = [
      part(ball(0.27), skin, { p: [0, 0.2, 0.03], s: [1.1, 0.92, 1] }),
      part(cone(0.07, 0.24, 6), skin, { p: [0, 0.16, 0.36], r: [1.75, 0, 0] }),
      part(box(0.3, 0.05, 0.06), accent, {
        p: [0, 0.28, 0.25],
        r: [0.2, 0, 0],
      }),
      part(box(0.2, 0.025, 0.05), 0x2a1210, { p: [0, 0.04, 0.26] }),
    ];
    for (const s of [-1, 1])
      head.push(
        part(cone(0.11, 0.4, 4), skin, {
          p: [s * 0.4, 0.26, -0.03],
          r: [0, 0, -s * 1.3],
          s: [1, 1, 0.4],
        }),
        part(ball(0.05, 8, 6), eye, { p: [s * 0.11, 0.22, 0.26] }),
        part(cone(0.022, 0.08, 4), bone, { p: [s * 0.07, 0.07, 0.28] }),
      );
    head.push(
      ...(kind === "grunt"
        ? [
            part(half(0.29, 0.42), iron, { p: [0, 0.24, 0] }),
            part(cone(0.05, 0.2, 6), bone, { p: [0, 0.6, 0] }),
          ]
        : [
            part(half(0.3, 0.5), cloth, {
              p: [0, 0.2, -0.04],
              r: [-0.4, 0, 0],
            }),
            part(cone(0.1, 0.28, 8), cloth, {
              p: [0, 0.5, -0.16],
              r: [-0.8, 0, 0],
            }),
          ]),
    );
    const pack =
      kind === "grunt"
        ? [
            part(box(0.3, 0.26, 0.18), accent, { p: [0, 0.26, -0.24] }),
            part(cyl(0.06, 0.06, 0.38), bone, {
              p: [0, 0.42, -0.24],
              r: [0, 0, Math.PI / 2],
            }),
          ]
        : [
            part(cyl(0.11, 0.09, 0.36), accent, {
              p: [0.06, 0.28, -0.22],
              r: [0, 0, 0.3],
            }),
          ];
    return {
      dims: {
        hip: 0.36,
        torso: 0.4,
        shoulder: 0.25,
        arm: 0.38,
        leg: 0.36,
        legGap: 0.12,
      },
      scale: kind === "grunt" ? 1.08 : 0.96,
      outline: false,
      torso: join([
        part(ball(0.22), skin, { p: [0, 0.18, 0], s: [1, 1.05, 0.9] }),
        part(cyl(0.19, 0.25, 0.28, 10), cloth, { p: [0, 0.2, 0] }),
        part(cyl(0.26, 0.26, 0.07, 10), accent, { p: [0, 0.06, 0] }),
        ...pack,
      ]),
      head: join(head),
      armL: arm(),
      armR: arm(),
      legL: leg(),
      legR: leg(),
      weapon:
        kind === "grunt"
          ? join([
              part(cyl(0.028, 0.03, 0.5), 0x5a4028, { p: [0, 0.1, 0] }),
              part(
                blade(
                  [
                    [0, 0.28],
                    [0.26, 0.16],
                    [0.32, 0.44],
                    [0.1, 0.56],
                    [0, 0.5],
                  ],
                  0.03,
                ),
                iron,
              ),
              part(box(0.1, 0.2, 0.1), accent, { p: [0, 0.4, 0] }),
            ])
          : join([
              part(ball(0.13), 0x2c2a30, { p: [0, 0.12, 0] }),
              part(cyl(0.02, 0.02, 0.1), 0xffa030, { p: [0, 0.28, 0] }),
            ]),
    };
  }
  throw new Error(kind);
}
