#!/usr/bin/env python3
"""Make the game's sound effects with MOSS-SoundEffect on GPU 1.

    ../../moss-soundeffect/.venv/bin/python scripts/gen-audio.py [name ...]

Clips are trimmed, levelled and written to public/static/audio/fx-<name>-<take>.ogg.
"""

import os
import sys
from pathlib import Path

os.environ.setdefault("CUDA_VISIBLE_DEVICES", "1")
os.environ.setdefault("TORCHDYNAMO_DISABLE", "1")
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "static" / "audio"

DRY = ", one single game sound effect, clean, no music, no voice"
NOT = "speech, words, talking, singing, music, noise, hiss, echo"

# name: (prompt, takes, longest kept seconds, peak)
CLIPS = {
    # melee and arrows
    "swing": ("a light fast blade whoosh through the air" + DRY, 3, 0.45, 0.6),
    "swing-big": ("a heavy weapon swung hard, deep whoosh" + DRY, 2, 0.8, 0.7),
    "hit": ("a punchy weapon impact on leather armour, crisp thud" + DRY, 3, 0.4, 0.8),
    "hit-heavy": ("a huge crushing blow, bone and wood smash" + DRY, 2, 0.8, 0.9),
    "clank": ("a mace glancing off a metal shield, short clank" + DRY, 2, 0.5, 0.6),
    "shot": ("a bowstring twang and an arrow flying off" + DRY, 3, 0.5, 0.6),
    # skills
    "boom": ("a magical explosion with a deep rumble and debris" + DRY, 2, 1.6, 0.9),
    "cast": ("a holy magic spell chime with a rising shimmer" + DRY, 2, 1.0, 0.6),
    "awaken": (
        "an epic rising power-up surge ending in a bright burst" + DRY,
        1,
        2.6,
        0.8,
    ),
    "beam": ("a sustained humming beam of holy energy" + DRY, 1, 3.0, 0.5),
    "dodge": ("a quick cloth rustle and air swish of a dodge roll" + DRY, 2, 0.45, 0.5),
    "ui": ("a soft wooden click for a menu button" + DRY, 1, 0.2, 0.4),
    "win": ("a short warm triumphant bell and harp flourish", 1, 3.0, 0.7),
    "roar": ("a huge ox monster bellowing a deep angry roar", 2, 1.8, 0.9),
    # the heroes' voices are made by gen-voices.py
}


# Sounds mixed from several generations: name: ([(prompt, loudness, low cut Hz)],
# longest, peak). The low cut keeps a layer out of the bass, so it is heard over it.
ARC = (
    "loud electricity arcing and crackling, a sharp buzzing zzzt of high voltage, "
    "continuous"
)
LAYERED = {
    # the held lightning beam and the lunge: crackle over a bass rumble
    "zap": (
        [
            (ARC, 0.11, 1500),
            ("a deep bass electric hum with low rolling thunder rumble", 0.2, 0),
        ],
        3.0,
        0.8,
    ),
    # a single strike: the leap coming down
    "thunder": (
        [
            ("one close thunder clap with a huge deep bass boom and rumble", 0.25, 0),
            (ARC, 0.08, 1500),
        ],
        1.8,
        0.95,
    ),
}


def tidy(wav, rate, longest, peak):
    """Mono, starting at the sound, cut to length with a soft tail, at a set peak."""
    import numpy as np

    x = wav.detach().float().cpu().numpy()
    while x.ndim > 1:
        x = x.mean(axis=0)
    loud = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.08)
    x = x[max(0, loud[0] - int(rate * 0.005)) :][: int(rate * longest)]
    fade = min(len(x), int(rate * min(0.12, longest / 3)))
    x[-fade:] *= np.linspace(1, 0, fade)
    return x * (peak / max(np.abs(x).max(), 1e-6))


def layered(pipe, name):
    """Each layer is generated on its own, so none drowns the others out."""
    import numpy as np
    import soundfile as sf

    layers, longest, peak = LAYERED[name]
    mix = np.zeros(int(pipe.sample_rate * longest))
    for i, (prompt, level, cut) in enumerate(layers):
        audio = pipe(
            prompt=prompt + DRY,
            seconds=longest + 1.0,
            num_inference_steps=60,
            cfg_scale=4.0,
            sigma_shift=5.0,
            seed=101 * (i + 1) + len(name),
            negative_prompt=NOT.replace("noise, hiss, ", ""),
        )
        x = tidy(audio, pipe.sample_rate, longest, 1.0)
        spectrum = np.fft.rfft(x)
        spectrum[np.fft.rfftfreq(len(x), 1 / pipe.sample_rate) < cut] = 0
        x = np.fft.irfft(spectrum, len(x))
        x *= level / max(np.sqrt(np.mean(x**2)), 1e-6)  # by loudness, not by peak
        mix[: len(x)] += x
    # rounding off the spikes of the crackle, so they do not push the rest down
    mix = np.tanh(mix * 1.5)
    mix *= peak / max(np.abs(mix).max(), 1e-6)
    sf.write(OUT / f"fx-{name}-1.ogg", mix, pipe.sample_rate)
    print(f"fx-{name}-1.ogg {longest:.2f}s", flush=True)


def main():
    import soundfile as sf
    import torch
    from moss_soundeffect_v2 import MossSoundEffectPipeline

    pipe = MossSoundEffectPipeline.from_pretrained(
        "OpenMOSS-Team/MOSS-SoundEffect-v2.0", torch_dtype=torch.bfloat16, device="cuda"
    )
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or [*CLIPS, *LAYERED]
    for name in names:
        if name in LAYERED:
            layered(pipe, name)
            continue
        prompt, takes, longest, peak = CLIPS[name]
        for take in range(1, takes + 1):
            audio = pipe(
                prompt=prompt,
                seconds=max(2.0, longest + 1.0),
                num_inference_steps=60,
                cfg_scale=4.0,
                sigma_shift=5.0,
                seed=take * 101 + len(name),
                negative_prompt=NOT if name != "win" else "",
            )
            clip = tidy(audio, pipe.sample_rate, longest, peak)
            sf.write(OUT / f"fx-{name}-{take}.ogg", clip, pipe.sample_rate)
            print(
                f"fx-{name}-{take}.ogg {len(clip) / pipe.sample_rate:.2f}s", flush=True
            )


if __name__ == "__main__":
    main()
