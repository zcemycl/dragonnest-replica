/** Lobby beds and one-shots under the Christmas bucket `audio/` prefix. */
export const LOBBY_AUDIO = {
  theme: "music-lobby.ogg",
  wind: "lobby-wind.ogg",
  gust: "lobby-gust.mp3",
  leaves: "lobby-leaves.mp3",
  birds: [
    "lobby-bird-1.mp3",
    "lobby-bird-2.mp3",
    "lobby-bird-3.mp3",
    "lobby-bird-4.mp3",
  ],
} as const;

export const LOBBY_AUDIO_FILES = [
  LOBBY_AUDIO.theme,
  LOBBY_AUDIO.wind,
  LOBBY_AUDIO.gust,
  LOBBY_AUDIO.leaves,
  ...LOBBY_AUDIO.birds,
] as const;

export const LOAD_FONTS = [
  "16px Metamorphous",
  '16px "Saira Variable"',
] as const;

export const LOBBY_GAIN = {
  theme: 0.32,
  wind: 0.3,
  bird: 0.26,
  leaves: 0.22,
  gust: 0.48,
} as const;

/** Generated clips, `audio/fx-<name>-<take>.ogg`: how many takes of each (gen-audio.py, and gen-voices.py for the heroes). */
export const FX_CLIPS = {
  swing: 3,
  "swing-big": 2,
  hit: 3,
  "hit-heavy": 2,
  clank: 2,
  shot: 3,
  boom: 2,
  cast: 2,
  awaken: 1,
  beam: 1,
  dodge: 2,
  ui: 1,
  win: 1,
  roar: 2,
  "cleric-attack": 3,
  "cleric-hurt": 2,
  "cleric-dodge": 2,
  "cleric-skill": 2,
  "archer-attack": 3,
  "archer-hurt": 2,
  "archer-dodge": 2,
  "archer-skill": 2,
} as const;

export type FxName = keyof typeof FX_CLIPS;

/** Clips that should sit under the rest; 1 when not listed. */
export const FX_GAIN: Partial<Record<FxName, number>> = {
  swing: 0.55,
  "swing-big": 0.65,
  dodge: 0.55,
  ui: 0.6,
  beam: 0.6,
  "cleric-attack": 0.85,
  "archer-attack": 0.8,
  "cleric-dodge": 0.65,
  "archer-dodge": 0.65,
};

/** Plays in the arena, well under the effects. */
export const BATTLE_MUSIC = { file: "music-battle.ogg", gain: 0.2 } as const;
