#!/usr/bin/env python3
"""Make the abandoned-village GLBs with the local Auto3D server.

Each one is a FLUX concept picture turned into a model by TRELLIS.2.

../../Auto3D_Local/.venv/bin/auto3d serve          # if it is not already running
scripts/gen-village-assets.py concepts [name ...]  # pictures, to look at first
scripts/gen-village-assets.py models   [name ...]  # GLBs into public/local-models/
scripts/gen-village-assets.py ground               # cobble texture in a GLB
"""

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUTO3D = Path(os.environ.get("AUTO3D_DIR", ROOT.parent.parent / "Auto3D_Local"))
MODELS = ROOT / "public" / "local-models"

STYLE = (
    "Hand-painted stylized fantasy game art, abandoned "
    "village, weathered and overgrown "
    "with moss and ivy, chunky exaggerated shapes, rich painterly textures, "
    "muted teal and warm ochre palette"
)

# name: (subject, seed, triangles, texture size)
ASSETS = {
    "cottage": (
        "a crooked timber-framed cottage with a sagging, half collapsed thatched roof, "
        "broken shutters, a leaning stone chimney",
        11,
        40000,
        2048,
    ),
    "ruin": (
        "a roofless ruined stone house, broken jagged walls, an empty arched doorway, "
        "fallen blocks at its base, a few charred roof beams",
        12,
        35000,
        2048,
    ),
    "windmill": (
        "an old derelict wooden windmill on a round stone base, torn ragged sails, "
        "missing planks",
        13,
        40000,
        2048,
    ),
    "chapel": (
        "a small ruined village chapel with a broken bell tower, a rusty bell, "
        "a cracked round window, holes in the slate roof",
        14,
        40000,
        2048,
    ),
    "well": (
        "an old stone water well with a broken wooden roof, "
        "a frayed rope and a tipped bucket",
        15,
        15000,
        1024,
    ),
    "cart": (
        "a broken wooden farm cart tipped on one side with "
        "a missing wheel and spilled hay",
        16,
        12000,
        1024,
    ),
    "gate": (
        "a tall leaning wooden village entrance gate, two thick posts and a crossbeam "
        "with a blank hanging signboard, tattered cloth",
        17,
        15000,
        1024,
    ),
    "stall": (
        "an abandoned wooden market stall with a torn faded red awning, broken crates "
        "and clay pots",
        18,
        15000,
        1024,
    ),
    "tree": (
        "an old gnarled twisted oak tree with a thick trunk, exposed roots and clumps "
        "of golden autumn leaves",
        19,
        30000,
        1024,
    ),
    "snag": (
        "a tall dead twisted tree with bare crooked branches and hanging moss",
        20,
        15000,
        1024,
    ),
    "wall": (
        "a short straight section of crumbling dry stone wall with moss and weeds, "
        "long and low",
        21,
        6000,
        1024,
    ),
    "lamp": (
        "a crooked wooden post holding a rusty iron lantern "
        "with a warm glowing amber light",
        22,
        8000,
        1024,
    ),
    "graves": (
        "a small cluster of three tilted mossy gravestones and a broken wooden cross "
        "on a mound of earth",
        23,
        10000,
        1024,
    ),
    "scarecrow": (
        "an eerie tattered scarecrow with a stitched burlap sack head, button eyes, a "
        "floppy straw hat and a ragged patched coat on a wooden pole",
        24,
        12000,
        1024,
    ),
    "barrels": (
        "a small pile of old wooden barrels and crates, one barrel broken open",
        25,
        10000,
        1024,
    ),
    "ferns": (
        "a dense low clump of wild ferns, tall weeds and small white flowers",
        26,
        6000,
        1024,
    ),
    "rocks": ("a cluster of rounded mossy boulders", 27, 6000, 1024),
    # the forest round the village: hundreds are drawn, so very few triangles each
    "pine": (
        "a tall dense dark green fir tree with layered "
        "drooping branches down to the ground",
        30,
        3500,
        1024,
    ),
    "grove": (
        "a dense clump of three leafy forest trees growing "
        "close together, thick full dark green "
        "and olive foliage reaching almost to the ground",
        31,
        6000,
        1024,
    ),
    "campfire": (
        "a campfire of crossed charred logs inside a ring "
        "of stones, small glowing embers, "
        "no flames",
        28,
        8000,
        1024,
    ),
    "bench": (
        "a fallen mossy log used as a seat, with a rolled "
        "blanket and a worn leather pack",
        29,
        8000,
        1024,
    ),
}


def call(tool, **args):
    cmd = [str(AUTO3D / ".venv/bin/auto3d"), "call", tool]
    cmd += [f"{k}={v}" for k, v in args.items()]
    subprocess.run(cmd, check=True)


def latest(name, leaf):
    found = sorted((AUTO3D / "outputs").glob(f"*_{name}/{leaf}"))
    return found[-1] if found else None


COBBLE = (
    "seamless tileable ground texture seen straight from "
    "above, old worn village cobblestones, "
    "irregular rounded stones of different sizes, dirt, "
    "moss and tiny weeds in the gaps, "
    "hand-painted stylized fantasy game art, muted teal grey and warm ochre palette, "
    "flat even lighting, fills the whole image, no objects, no perspective"
)
# Runs in TRELLIS.2's environment, which has trimesh.
# A textured quad, so it loads like any prop.
QUAD = """
import sys, trimesh
from PIL import Image
corners = [[0,0,0],[1,0,0],[1,0,-1],[0,0,-1]]
m = trimesh.Trimesh(corners, [[0,1,2],[0,2,3]], process=False)
img = Image.open(sys.argv[1]).convert('RGB')
m.visual = trimesh.visual.TextureVisuals(uv=[[0,0],[1,0],[1,1],[0,1]],
    material=trimesh.visual.material.PBRMaterial(baseColorTexture=img))
m.export(sys.argv[2])
"""


def ground():
    if latest("village-cobble-tex", "image.png") is None:
        call(
            "text_to_image",
            prompt=COBBLE,
            seed=5,
            frame_for_3d="false",
            name="village-cobble-tex",
        )
    python = AUTO3D.parent / "TRELLIS.2/.venv312/bin/python"
    subprocess.run(
        [
            python,
            "-c",
            QUAD,
            latest("village-cobble-tex", "image.png"),
            MODELS / "prop-village-cobble.glb",
        ],
        check=True,
    )


def model(name, art, seed, tris, tex):
    """One GLB. A worker that ran out of GPU memory is restarted and tried again."""
    quality = "fast" if name in ("pine", "grove") else "balanced"  # far off, so quick
    args = dict(
        image=art,
        quality=quality,
        seed=seed,
        decimation_target=tris,
        texture_size=tex,
        texture_format="webp",
        name=f"village-{name}",
        save_to=MODELS / f"prop-village-{name}.glb",
    )
    try:
        call("image_to_3d", **args)
    except subprocess.CalledProcessError:
        call("unload_models")
        call("image_to_3d", **args)


def main():
    if sys.argv[1] == "ground":
        return ground()
    mode, names = sys.argv[1], sys.argv[2:] or list(ASSETS)
    failed = []
    for name in names:
        subject, seed, tris, tex = ASSETS[name]
        try:
            if mode == "concepts":
                call(
                    "text_to_image",
                    prompt=f"{subject}. {STYLE}",
                    seed=seed,
                    name=f"village-{name}-art",
                )
            else:
                art = latest(f"village-{name}-art", "*.png")
                if art is None:
                    raise FileNotFoundError(f"no concept picture for {name}")
                model(name, art, seed, tris, tex)
        except Exception as e:  # one bad asset must not stop the batch
            print(f"{name}: {e}", file=sys.stderr)
            failed.append(name)
    if failed:
        sys.exit(f"failed: {' '.join(failed)}")


if __name__ == "__main__":
    main()
