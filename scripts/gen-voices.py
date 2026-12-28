#!/usr/bin/env python3
"""Make the heroes' fighting shouts with Qwen3-TTS VoiceDesign on GPU 1.

../../qwen-voice/.venv/bin/python scripts/gen-voices.py [class ...]

The voice is described in words; several tries of each shout are made and the
one of the most fitting length is kept, as public/static/audio/fx-<name>-<take>.ogg.
"""

import os
import sys
from pathlib import Path

os.environ.setdefault("CUDA_VISIBLE_DEVICES", "1")

OUT = Path(__file__).resolve().parent.parent / "public" / "static" / "audio"
TRIES = 8
# the pitch each voice should sit near, Hz: the closest try is kept
PITCH = {"archer": 620, "cleric": 270}

VOICES = {
    "archer": (
        "A cute teenage anime girl, about fifteen years old. Very high-pitched, "
        "bright, sharp and youthful voice, never mature or breathy. "
        "Short energetic fighting shouts, like an anime battle."
    ),
    "cleric": (
        "A teenage anime boy, about seventeen years old, with a deep, low-pitched, "
        "chesty male voice. Firm and spirited, clearly a young man and never "
        "squeaky or girlish. "
        "Short energetic fighting shouts, like an anime battle."
    ),
}

# kind: (shouts in Japanese, longest kept seconds, peak)
SHOUTS = {
    "attack": (["はっ！", "ふっ！", "やっ！"], 0.55, 0.65),
    "hurt": (["うっ！", "くっ！"], 0.6, 0.7),
    "dodge": (["ほっ！", "よっ！"], 0.45, 0.55),
    "skill": (["はああっ！", "やああっ！"], 1.1, 0.75),
}


def tidy(x, rate, longest, peak):
    """Starting at the sound, silent tail gone, cut to length, at a set peak."""
    import numpy as np

    loud = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.06)
    x = x[max(0, loud[0] - int(rate * 0.005)) : loud[-1] + int(rate * 0.04)]
    whole = len(x) / rate
    x = x[: int(rate * longest)].copy()
    fade = min(len(x), int(rate * 0.07))
    x[-fade:] *= np.linspace(1, 0, fade)
    return x * (peak / max(np.abs(x).max(), 1e-6)), whole


def off_key(clip, rate, pitch):
    """How many octaves a try sits from the wanted pitch."""
    import librosa
    import numpy as np

    f0 = librosa.pyin(clip, fmin=70, fmax=900, sr=rate, frame_length=2048)[0]
    f0 = f0[~np.isnan(f0)]
    return abs(np.log2(np.median(f0) / pitch)) if len(f0) else 9.0


def main():
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel

    model = Qwen3TTSModel.from_pretrained(
        "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign",
        device_map="cuda:0",
        dtype=torch.bfloat16,
        attn_implementation="sdpa",
    )
    for who in sys.argv[1:] or list(VOICES):
        for kind, (lines, longest, peak) in SHOUTS.items():
            for take, line in enumerate(lines, 1):
                found = []
                for attempt in range(TRIES):
                    torch.manual_seed(100 * take + attempt)
                    wavs, rate = model.generate_voice_design(
                        text=line,
                        language="Japanese",
                        instruct=VOICES[who],
                        max_new_tokens=48,
                    )
                    found.append(tidy(wavs[0], rate, longest, peak))
                # a crisp shout in the right register: no click, no drawn-out line
                clip, whole = min(
                    found,
                    key=lambda c: off_key(c[0], rate, PITCH[who])
                    + abs(c[1] - longest * 0.75),
                )
                name = f"fx-{who}-{kind}-{take}.ogg"
                sf.write(OUT / name, clip, rate)
                print(f"{name} {len(clip) / rate:.2f}s (was {whole:.2f}s)", flush=True)


if __name__ == "__main__":
    main()
