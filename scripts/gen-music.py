#!/usr/bin/env python3
"""Make the two looping background tracks with ACE-Step 1.5 on GPU 1.

../../ACE-Step-1.5/.venv/bin/python scripts/gen-music.py [name ...]
"""

import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("CUDA_VISIBLE_DEVICES", "1")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "static" / "audio"
ACE = Path(os.environ.get("ACE_DIR", ROOT.parent.parent / "ACE-Step-1.5"))

# name: (caption, bpm, seconds, seed)
TRACKS = {
    "lobby": (
        "calm instrumental fantasy campfire theme, soft acoustic guitar and lute, "
        "wooden flute melody, light strings, warm, gentle, peaceful, no drums",
        72,
        64,
        11,
    ),
    "battle": (
        "instrumental fantasy adventure battle theme, driving hand drums, strings "
        "ostinato, lute and low flute, heroic but restrained, background game music",
        112,
        80,
        23,
    ),
}
OVERLAP = 3.0


def loop(wav, rate):
    """Fold the last seconds into the first, so the track repeats without a seam."""
    import numpy as np

    n = int(rate * OVERLAP)
    ramp = np.linspace(0, 1, n)[:, None]
    body = wav[:-n].copy()
    body[:n] = body[:n] * np.sqrt(ramp) + wav[-n:] * np.sqrt(1 - ramp)
    return body * (0.7 / max(np.abs(body).max(), 1e-6))


def main():
    sys.path.insert(0, str(ACE))
    import soundfile as sf
    from acestep.handler import AceStepHandler
    from acestep.inference import GenerationConfig, GenerationParams, generate_music
    from acestep.llm_inference import LLMHandler

    dit = AceStepHandler()
    message, ok = dit.initialize_service(
        project_root=str(ACE), config_path="acestep-v15-turbo", device="auto"
    )
    if not ok:
        sys.exit(message)
    for name in sys.argv[1:] or list(TRACKS):
        caption, bpm, seconds, seed = TRACKS[name]
        params = GenerationParams(
            caption=caption,
            lyrics="[Instrumental]",
            instrumental=True,
            bpm=bpm,
            duration=seconds,
            inference_steps=8,
            seed=seed,
            thinking=False,
            use_cot_metas=False,
            use_cot_caption=False,
            use_cot_language=False,
        )
        config = GenerationConfig(
            batch_size=1, audio_format="wav", use_random_seed=False, seeds=[seed]
        )
        with tempfile.TemporaryDirectory() as tmp:
            result = generate_music(dit, LLMHandler(), params, config, save_dir=tmp)
            if not result.success:
                sys.exit(f"{name}: {result.error}")
            wav, rate = sf.read(result.audios[0]["path"], always_2d=True)
        track = loop(wav, rate)
        out = OUT / f"music-{name}.ogg"
        with sf.SoundFile(out, "w", rate, track.shape[1], format="OGG") as f:
            # in pieces: libsndfile can crash on a whole track of vorbis at once
            for i in range(0, len(track), rate):
                f.write(track[i : i + rate])
        print(f"{out.name} {len(track) / rate:.1f}s", flush=True)


if __name__ == "__main__":
    main()
