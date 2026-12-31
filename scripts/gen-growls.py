#!/usr/bin/env python3
"""Make the monsters' growls with MOSS-SoundEffect on GPU 1.

    ../../moss-soundeffect/.venv/bin/python scripts/gen-growls.py [monster ...]

Writes public/static/audio/fx-<monster>-<cry>-<take>.ogg. They are described as
animals: a speech model made them sound like people.
"""

import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# the GPU settings, trimming and output folder of the other effects
spec = importlib.util.spec_from_file_location("gen_audio", HERE / "gen-audio.py")
fx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fx)

END = ", fantasy monster creature sound effect, animal vocalization, no words, no music"
NOT = "human voice, person, speech, words, talking, singing, music, noise, hiss"
# monster: cry: (prompt, longest kept seconds)
GROWLS = {
    "goblin": {
        "yell": (
            "a small vicious creature snarling and screeching, "
            "like an angry hyena and a raptor",
            1.4,
        ),
        "hurt": ("a small beast yelping sharply in pain, short squeal", 0.6),
        "die": ("a small creature's dying shriek fading into a gurgle", 1.8),
    },
    "brute": {
        "yell": (
            "a huge wild boar monster growling and squealing aggressively, "
            "deep and wet",
            1.6,
        ),
        "hurt": ("a large boar grunting sharply in pain, one deep squeal", 0.7),
        "die": (
            "a huge beast groaning as it dies, deep wheezing moan falling away",
            2.0,
        ),
    },
    "boss": {
        "yell": (
            "a gigantic bull demon roaring, enormous lion and bear roar, "
            "thunderous and very deep",
            2.5,
        ),
        "hurt": (
            "a gigantic beast snorting and bellowing in pain, short and very deep",
            0.9,
        ),
        "die": (
            "a colossal monster's final death roar, "
            "deep bellow collapsing into a rumbling growl",
            3.0,
        ),
    },
    # the Mistwood's
    "thornling": {
        "yell": (
            "a small creature made of wood hissing and chittering, dry twigs "
            "creaking and snapping",
            1.4,
        ),
        "hurt": ("a small forest critter's sharp squeak with a crack of dry wood", 0.6),
        "die": ("a small creature's thin dying chitter as branches splinter", 1.8),
    },
    "sporecap": {
        "yell": (
            "a small toad-like creature croaking and gurgling angrily, wet and nasal",
            1.4,
        ),
        "hurt": ("a squishy little beast letting out a short wet croak of pain", 0.6),
        "die": (
            "a small toad creature's deflating wheezing croak with a soft puff",
            1.8,
        ),
    },
    "mossback": {
        "yell": (
            "a huge troll beast's deep grinding roar, rocks scraping together",
            1.6,
        ),
        "hurt": ("a massive creature's short low grunt with a crunch of stone", 0.7),
        "die": ("a giant beast's long low moan as boulders crumble", 2.0),
    },
    "warden": {
        "yell": (
            "a gigantic forest demon's eerie bellowing elk bugle and roar, "
            "thunderous, echoing",
            2.5,
        ),
        "hurt": ("a gigantic stag beast's harsh deep snort and bellow of pain", 0.9),
        "die": (
            "a colossal stag monster's long mournful dying call falling into a "
            "rumble, wood cracking",
            3.0,
        ),
    },
}


def main():
    import soundfile as sf
    import torch
    from moss_soundeffect_v2 import MossSoundEffectPipeline

    pipe = MossSoundEffectPipeline.from_pretrained(
        "OpenMOSS-Team/MOSS-SoundEffect-v2.0", torch_dtype=torch.bfloat16, device="cuda"
    )
    for who in sys.argv[1:] or list(GROWLS):
        for cry, (prompt, longest) in GROWLS[who].items():
            for take in (1, 2):
                audio = pipe(
                    prompt=prompt + END,
                    seconds=max(2.0, longest + 1.0),
                    num_inference_steps=60,
                    cfg_scale=4.0,
                    sigma_shift=5.0,
                    seed=take * 977 + len(prompt),
                    negative_prompt=NOT,
                )
                clip = fx.tidy(audio, pipe.sample_rate, longest, 0.8)
                name = f"fx-{who}-{cry}-{take}.ogg"
                sf.write(fx.OUT / name, clip, pipe.sample_rate)
                print(f"{name} {len(clip) / pipe.sample_rate:.2f}s", flush=True)


if __name__ == "__main__":
    main()
