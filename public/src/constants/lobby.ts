/** The lobby: a camp in the abandoned village at dusk. Colours are sRGB hex; lengths in metres. */
export const LOBBY = {
  sky: {
    sky: [0x1d2a52, 0x6b5a86, 0xf0a56a] as [number, number, number],
    sun: 0xffb46a,
    sunDir: [0.22, 0.2, -1] as [number, number, number],
    floor: "path" as const,
  },
  fog: [0x7d6a80, 16, 85] as const,
  hemi: [0x9fb0ee, 0x4a3a30, 1.15] as const,
  /** The setting sun, behind the village: it edges roofs and shoulders in orange. */
  sun: { color: 0xffa860, power: 2.4, at: [4, 6, -9] as const },
  /** From the camera's side, so a face is never dark. */
  fill: { color: 0xdfe4ff, power: 0.85, at: [-3, 4, 7] as const },
  /** The campfire between them: where it sits, and its light. */
  fire: { at: [0, 0, -0.9] as const, color: 0xff8a2e, power: 14 },
  rim: 0xffc27a,
  grass: {
    low: 0x2a5a1c,
    high: 0x80ac30,
    crest: 0xf0e080,
    near: 1364,
    far: 1481,
    /** Near tufts reach this far toward the camera, past a pick's stand. */
    front: 6.5,
  },
  bark: [0x4a3626, 0x8a6a48] as const,
  tree: [-1.1, 0, -3.2] as const,
  leaves: [0x2a5220, 0x4f8c28, 0x9acc3a, 0xf4ee86] as const,
  /** Where each class stands in the lobby: [x, y, z]. */
  stand: {
    cleric: [-1.35, 0, 0.1] as const,
    archer: [1.35, 0, 0.1] as const,
  },
  /** After a pick: walk here, filling about 80% of the screen height. */
  front: {
    cleric: [0, 0, 4.7] as const,
    archer: [0, 0, 4.58] as const,
  },
  /** Camera look height once that class is in front. */
  look: { cleric: 0.66, archer: 0.74 },
  walk: 2.2,
  sheathe: 1,
  /** Models look along +Z at yaw 0, toward the lobby camera. */
  face: 0,
} as const;

/** Wind fronts cross the meadow this way; each is span m behind the last and runs at speed m/s. */
export const WIND = { dir: [0.86, 0.51], span: 5.4, speed: 3.2 } as const;

/** Start: he draws his weapon over draw s, stands ready, and the fight opens after hold s at the earliest. */
export const LOBBY_START = { draw: 1.05, hold: 2.7 } as const;
