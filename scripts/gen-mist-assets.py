#!/usr/bin/env python3
"""Make the Mistwood arena's scenery and monsters with the local Auto3D server.

Each one is a FLUX concept picture turned into a model by TRELLIS.2.

../../Auto3D_Local/.venv/bin/auto3d serve       # if it is not already running
scripts/gen-mist-assets.py concepts [name ...]  # pictures, to look at first
scripts/gen-mist-assets.py models   [name ...]  # scenery into public/local-models/,
                                                # monsters into .cache/mist/ (unrigged)

The monsters are then rigged and animated by scripts/rig_monsters.py.
"""

import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# how the village props are asked for
spec = importlib.util.spec_from_file_location("village", HERE / "gen-village-assets.py")
village = importlib.util.module_from_spec(spec)
spec.loader.exec_module(village)

RAW = HERE.parent / ".cache" / "mist"

SCENERY_STYLE = (
    "Hand-painted stylized fantasy game asset, isolated on a blank background, "
    "damp, mossy, "
    "chunky exaggerated shapes, rich painterly textures, cold blue green palette"
)
MONSTER_STYLE = (
    "full body, front view, symmetrical A-pose, standing upright on two clearly "
    "separated legs, both arms held out and down away from the body, empty hands, "
    "stylized fantasy game character, hand-painted textures, chunky exaggerated "
    "shapes, plain background"
)

# name: (subject, seed, triangles, texture size)
SCENERY = {
    "oak": (
        "a huge ancient twisted tree with a very thick trunk, sprawling exposed "
        "roots, hanging beards of pale moss and a sparse dark canopy",
        41,
        25000,
        1024,
    ),
    "pine": (
        "a tall slender dark fir tree with a long bare trunk and ragged drooping "
        "branches",
        42,
        3500,
        1024,
    ),
    "snag": (
        "a tall dead pale tree with a hollow split trunk and crooked claw-like "
        "bare branches",
        43,
        8000,
        1024,
    ),
    "roots": (
        "a natural archway made of two giant gnarled roots twisting together, "
        "covered in moss",
        44,
        20000,
        1024,
    ),
    "stone": (
        "a tall weathered standing stone carved with faintly glowing turquoise "
        "runes, moss at its base",
        45,
        8000,
        1024,
    ),
    "shrine": (
        "a small abandoned forest shrine, a moss covered stone altar with a carved "
        "stag skull and two stone lanterns glowing pale green",
        46,
        25000,
        2048,
    ),
    "glowcaps": (
        "a cluster of tall bioluminescent mushrooms with glowing cyan caps on a "
        "mossy mound",
        47,
        8000,
        1024,
    ),
    "log": (
        "a long fallen hollow tree trunk covered in moss and shelf fungus, lying "
        "on the ground",
        48,
        8000,
        1024,
    ),
}

MONSTERS = {
    # grunt
    "thornling": (
        "a small mischievous forest imp made of gnarled bark and twigs, a big "
        "head like a knotted stump with two glowing green eyes, leaf tufts, "
        "short legs, long thorny claws",
        51,
        12000,
        1024,
    ),
    # thrower
    "sporecap": (
        "a small hunched mushroom goblin with a very wide spotted purple mushroom "
        "cap for a head, glowing yellow eyes under the brim, pale stalk body, "
        "stubby legs",
        52,
        12000,
        1024,
    ),
    # brute
    "mossback": (
        "a massive hulking swamp troll golem of mossy boulders and thick roots, "
        "huge fists, small head sunk between broad shoulders, glowing amber eyes, "
        "short thick legs",
        53,
        25000,
        2048,
    ),
    # boss
    "warden": (
        "a towering forest guardian demon with a bleached stag skull head and "
        "great branching antlers, glowing turquoise eyes, a body of dark twisted "
        "wood and bone, a ragged cape of moss, long clawed arms",
        54,
        45000,
        2048,
    ),
}


def make(mode, name):
    monster = name in MONSTERS
    subject, seed, tris, tex = (MONSTERS if monster else SCENERY)[name]
    style = MONSTER_STYLE if monster else SCENERY_STYLE
    if mode == "concepts":
        village.call(
            "text_to_image",
            prompt=f"{subject}. {style}",
            seed=seed,
            name=f"mist-{name}-art",
        )
        return
    art = village.latest(f"mist-{name}-art", "*.png")
    if art is None:
        raise FileNotFoundError(f"no concept picture for {name}")
    if monster:
        RAW.mkdir(parents=True, exist_ok=True)
        out = RAW / f"{name}.glb"
    else:
        out = village.MODELS / f"prop-mist-{name}.glb"
    args = dict(
        image=art,
        # drawn by the hundred and seen through fog, so quick
        quality="fast" if name == "pine" else "balanced",
        seed=seed,
        decimation_target=tris,
        texture_size=tex,
        texture_format="webp",
        name=f"mist-{name}",
        save_to=out,
    )
    try:
        village.call("image_to_3d", **args)
    except village.subprocess.CalledProcessError:
        village.call("unload_models")
        village.call("image_to_3d", **args)


def main():
    mode, names = sys.argv[1], sys.argv[2:] or [*MONSTERS, *SCENERY]
    failed = []
    for name in names:
        try:
            make(mode, name)
        except Exception as e:  # one bad asset must not stop the batch
            print(f"{name}: {e}", file=sys.stderr)
            failed.append(name)
    if failed:
        sys.exit(f"failed: {' '.join(failed)}")


if __name__ == "__main__":
    main()
