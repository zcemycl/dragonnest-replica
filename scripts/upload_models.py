#!/usr/bin/env python3
"""Upload GLBs to the bucket's models/ prefix, cached by browsers for a year.

    python3 scripts/upload_models.py [--dry-run] public/local-models/pig.glb ...

Each file's fingerprint is written to
public/src/constants/model-versions.ts and becomes its `?v=`,
so only a changed model is downloaded again. A model's -low copy,
if it is beside it, goes too. Commit that list and deploy for
players to get the new models. Needs the aws CLI.
"""

import argparse
import hashlib
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

BUCKET = "leo-leung-dn-vibe-test-christmas"
ORIGIN = f"https://{BUCKET}.s3.eu-west-2.amazonaws.com"
CACHE = "public, max-age=31536000, immutable"
VERSIONS = (
    Path(__file__).resolve().parent.parent / "public/src/constants/model-versions.ts"
)

HEADER = """/** Written by scripts/upload_models.py: each uploaded model's
 * fingerprint, its URL's `?v=`. */
export const MODEL_HASHES: Record<string, string> = {"""


def read_versions():
    if not VERSIONS.exists():
        return {}
    return dict(re.findall(r'"([^"]+\.glb)": "(\w+)"', VERSIONS.read_text()))


def write_versions(versions):
    rows = "".join(f'\n  "{k}": "{v}",' for k, v in sorted(versions.items()))
    VERSIONS.write_text(HEADER + (rows + "\n" if rows else "") + "};\n")


def with_low_copies(paths):
    files = {}
    for path in paths:
        if path.suffix != ".glb" or not path.is_file():
            sys.exit(f"Not a GLB file: {path}")
        if path.name.startswith("kit-"):
            sys.exit(
                f"{path.name} lives under assets/, which this script does not upload."
            )
        files[path.name] = path
        if path.stem.endswith("-low"):
            continue
        low = path.with_name(f"{path.stem}-low.glb")
        if low.is_file():
            files[low.name] = low
            if low.stat().st_mtime < path.stat().st_mtime:
                print(
                    f"warning: {low.name} is older than {path.name}; rerun low_poly.py?"
                )
        else:
            print(f"warning: no {low.name}; phones keep any old one already on S3")
    return files


def check(name, version):
    """The object must be readable by anyone, and carry the cache header."""
    request = urllib.request.Request(
        f"{ORIGIN}/models/{name}?v={version}", method="HEAD"
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            cache = response.headers.get("cache-control")
    except OSError as error:
        sys.exit(f"{name} uploaded, but it cannot be read publicly: {error}")
    if cache != CACHE:
        print(f"warning: {name} has Cache-Control {cache!r}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("--dry-run", action="store_true", help="show what would happen")
    args = parser.parse_args()

    versions = read_versions()
    for name, path in with_low_copies(args.files).items():
        version = hashlib.sha256(path.read_bytes()).hexdigest()[:10]
        command = [
            "aws",
            "s3",
            "cp",
            str(path),
            f"s3://{BUCKET}/models/{name}",
            "--cache-control",
            CACHE,
            "--content-type",
            "model/gltf-binary",
        ]
        if args.dry_run:
            print(f"would upload {name} as ?v={version}")
            continue
        subprocess.run(command, check=True)
        check(name, version)
        # after each file, so the list matches the bucket if a later one fails
        versions[name] = version
        write_versions(versions)
        print(f"{name} ?v={version}")


if __name__ == "__main__":
    main()
