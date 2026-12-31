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
  gust: 0.2,
} as const;

/** Generated clips, `audio/fx-<name>-<take>.ogg`: how many takes of each (gen-audio.py; gen-voices.py for the heroes, gen-growls.py for monsters). */
export const FX_CLIPS = {
  swing: 3,
  "swing-big": 2,
  hit: 3,
  "hit-heavy": 2,
  clank: 2,
  shot: 3,
  boom: 2,
  cast: 2,
  zap: 1,
  thunder: 1,
  dodge: 2,
  ui: 1,
  win: 1,
  "cleric-attack": 3,
  "cleric-hurt": 2,
  "cleric-dodge": 2,
  "cleric-skill": 2,
  "archer-attack": 3,
  "archer-hurt": 2,
  "archer-dodge": 2,
  "archer-skill": 2,
  "goblin-yell": 2,
  "goblin-hurt": 2,
  "goblin-die": 2,
  "brute-yell": 2,
  "brute-hurt": 2,
  "brute-die": 2,
  "boss-yell": 2,
  "boss-hurt": 2,
  "boss-die": 2,
  "thornling-yell": 2,
  "thornling-hurt": 2,
  "thornling-die": 2,
  "sporecap-yell": 2,
  "sporecap-hurt": 2,
  "sporecap-die": 2,
  "mossback-yell": 2,
  "mossback-hurt": 2,
  "mossback-die": 2,
  "warden-yell": 2,
  "warden-hurt": 2,
  "warden-die": 2,
} as const;

export type FxName = keyof typeof FX_CLIPS;

/** Clips that should sit under the rest; 1 when not listed. */
export const FX_GAIN: Partial<Record<FxName, number>> = {
  swing: 0.55,
  "swing-big": 0.65,
  dodge: 0.55,
  ui: 0.6,
  "cleric-attack": 0.85,
  "archer-attack": 0.8,
  "cleric-dodge": 0.65,
  "archer-dodge": 0.65,
  "goblin-yell": 0.55,
  "goblin-hurt": 0.6,
  "goblin-die": 0.65,
  "brute-yell": 0.85,
  "brute-hurt": 0.7,
  "boss-hurt": 0.8,
  "thornling-yell": 0.55,
  "thornling-hurt": 0.6,
  "thornling-die": 0.65,
  "sporecap-yell": 0.55,
  "sporecap-hurt": 0.6,
  "sporecap-die": 0.65,
  "mossback-yell": 0.85,
  "mossback-hurt": 0.7,
  "warden-hurt": 0.8,
};

/** Plays in the arena, well under the effects. */
export const BATTLE_MUSIC = { file: "music-battle.ogg", gain: 0.2 } as const;

/** The volume sliders: which volume, and its name. */
export const VOLUME_SLIDERS = [
  ["music", "Music"],
  ["hero", "Your voice"],
  ["foe", "Monster voices"],
] as const;
