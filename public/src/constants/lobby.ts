/** The lobby: a hill with one big tree, grass in the wind, and the sun above. Colours are sRGB hex; lengths in metres. */
export const LOBBY = {
  sky: {
    sky: [0x1c62c4, 0x5fb2ee, 0xd9ecf0] as [number, number, number],
    sun: 0xffc864,
    sunDir: [0.205, 0.365, -1] as [number, number, number],
    floor: "path" as const,
  },
  fog: [0xa9d2e4, 24, 110] as const,
  hemi: [0xbfdcff, 0x6a8a3c, 0.95] as const,
  /** Behind and above the tree: it lights the leaves from behind and lays their shade over him. */
  sun: { color: 0xffedc4, power: 2.7, at: [1.2, 9, -9] as const },
  /** From the camera's side, so his face is never dark. */
  fill: { color: 0xfff4e4, power: 0.6, at: [-3, 4, 7] as const },
  rim: 0xffe9b0,
  grass: {
    low: 0x2c6a1c,
    high: 0x84c22c,
    crest: 0xe4f47a,
    near: 1364,
    far: 1481,
    /** Near tufts reach this far toward the camera, past a pick's stand. */
    front: 6.5,
  },
  bark: [0x4a3626, 0x8a6a48] as const,
  leaves: [0x2a5220, 0x4f8c28, 0x9acc3a, 0xf4ee86] as const,
  tree: [-1.1, 0, -2.5] as const,
  /** Where each class stands in the lobby: [x, y, z]. */
  stand: {
    cleric: [-0.95, 0, 0.15] as const,
    archer: [1.05, 0, 0.05] as const,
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
