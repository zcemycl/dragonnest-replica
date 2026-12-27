/** Lobby beds and one-shots under the Christmas bucket `audio/` prefix. */
export const LOBBY_AUDIO = {
  theme: "lobby-theme.ogg",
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
  theme: 0.4,
  wind: 0.3,
  bird: 0.26,
  leaves: 0.22,
  gust: 0.48,
} as const;
