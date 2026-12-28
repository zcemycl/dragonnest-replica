# DragonNest Replica

![DragonNest Replica gameplay slideshow](docs/screenshots/slideshow.webp)

<details>
<summary>All screenshots</summary>

|                                                                                     |                                                                       |                                                                              |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Cleric](docs/screenshots/image.png)                                               | ![Saint Cross](<docs/screenshots/Screenshot 2026-12-25 161205.png>)   | ![Goblins](docs/screenshots/monsters-goblins.png)                            |
| ![Pigs](docs/screenshots/monsters-pigs.png)                                         | ![Ox boss](docs/screenshots/monsters-ox.png)                          | ![Cleric](<docs/screenshots/Screenshot 2026-12-25 163031.png>)               |
| ![Parry hitboxes](<docs/screenshots/Screenshot 2026-12-28 103528.png>)              | ![Archer attack](<docs/screenshots/Screenshot 2026-12-28 103954.png>) | ![Archer firing upward](<docs/screenshots/Screenshot 2026-12-28 104407.png>) |
| ![Archer jump with afterimage](<docs/screenshots/Screenshot 2026-12-28 104546.png>) | ![Archer kick](<docs/screenshots/Screenshot 2026-12-28 104638.png>)   |                                                                              |

</details>

## What I learnt

How to build a browser action game with a Claude agent, using local generative models for the art and sound.

### Tools

| What                                          | Tool                                                                           | Where                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Agent                                         | Claude Code                                                                    | Writes the game and the generator scripts, runs them, checks the result                                        |
| Game                                          | Three.js, React, TypeScript, Vite, Tailwind                                    | [`public/src/`](public/src/)                                                                                   |
| Skill effect meshes, textures, smoke and fire | Blender 5.3 (Blender MCP + `blender -b`), Cycles, Mantaflow, Pillow            | `art/vfx/` in the earlier `dn` prototype repo; loaded by [`vfx.ts`](public/src/game/vfx.ts)                    |
| Effects in motion                             | Three.js shaders, particles, bloom and impact post-processing                  | [`fx/`](public/src/game/fx/), [`particles/`](public/src/game/particles/), [`post.ts`](public/src/game/post.ts) |
| Sound effects and monster growls              | MOSS-SoundEffect v2.0                                                          | [`gen-audio.py`](scripts/gen-audio.py), [`gen-growls.py`](scripts/gen-growls.py)                               |
| Hero shouts                                   | Qwen3-TTS VoiceDesign (1.7B)                                                   | [`gen-voices.py`](scripts/gen-voices.py)                                                                       |
| Background music                              | ACE-Step 1.5 (turbo)                                                           | [`gen-music.py`](scripts/gen-music.py)                                                                         |
| Fallback sounds                               | Web Audio synthesiser                                                          | [`synth.ts`](public/src/game/synth.ts)                                                                         |
| Village and props                             | FLUX.2 klein (concept picture) → TRELLIS.2 (3D model), served by Auto3D Local  | [`gen-village-assets.py`](scripts/gen-village-assets.py)                                                       |
| Cobbled ground                                | FLUX.2 klein texture, packed into a GLB with trimesh                           | [`gen-village-assets.py`](scripts/gen-village-assets.py)                                                       |
| Wind over the lobby meadow                    | GLSL shader                                                                    | [`wind.ts`](public/src/game/wind.ts)                                                                           |
| Heroes and monsters                           | Rigged GLBs exported from Blender (heroes use a VRoid-style skeleton)          | S3 `models/`                                                                                                   |
| Checking the game                             | Playwright screenshots, then my own play-testing                               |                                                                                                                |
| Hosting                                       | S3 for assets, GitHub Pages for the game, Cognito and Lambda through Terraform | [`infrastructure/`](infrastructure/)                                                                           |

### How the Claude agent connects everything

```mermaid
flowchart TB
    me["Me: reference video, requests, play-testing"] <--> claude["Claude Code agent"]

    claude -->|"Blender MCP, blender -b"| blender["Blender<br/>effect meshes, textures,<br/>smoke and fire"]
    claude -->|"gen-village-assets.py"| auto3d["Auto3D Local<br/>FLUX.2 klein → TRELLIS.2"]
    claude -->|"gen-audio.py, gen-growls.py"| moss["MOSS-SoundEffect<br/>effects, growls"]
    claude -->|"gen-voices.py"| qwen["Qwen3-TTS<br/>hero shouts"]
    claude -->|"gen-music.py"| ace["ACE-Step 1.5<br/>music"]
    claude -->|"writes"| code["Game code<br/>Three.js + React"]

    blender -->|"GLB, WebP"| s3[("S3 bucket<br/>assets/ models/ audio/")]
    auto3d -->|"prop GLBs"| s3
    moss -->|"OGG"| s3
    qwen -->|"OGG"| s3
    ace -->|"OGG"| s3

    code -->|"GitHub Actions"| pages["GitHub Pages"]
    s3 -->|"loaded at runtime"| pages
    claude -->|"Playwright screenshots"| code
    pages --> me
```

The agent does not make the art or sound itself. It writes a script holding the prompts and seeds, runs it in that model's own Python environment, trims or converts the output, and wires it into the game. Uploads to S3 (`aws s3 sync`) happen when I ask.

### Lessons

- A speech model is the wrong tool for monsters: Qwen3-TTS cries sounded like people. A sound-effect model prompted with animal noises worked.
- The reverse holds for hero voices: the sound-effect model was bad at them, and a voice described in words to Qwen3-TTS did better.
- Making a concept picture first lets you judge the look before spending about 5 minutes on each 3D model.
- Effect textures stored as masks, not colours, can be tinted per class from one file.
- Keep prompts and seeds in scripts, so any asset can be remade.

## Project structure

| Path                                     | Role                                             | Stack                                                                |
| ---------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| [`public/`](public/)                     | Game SPA (npm workspace)                         | Vite + React 19 + TypeScript + Tailwind + Three.js + Amplify Cognito |
| [`public/src/game/`](public/src/game/)   | Combat, rigs, effects, world, audio              | Three.js                                                             |
| `public/static/audio/`                   | Generated sounds (not in git)                    | OGG, MP3                                                             |
| `public/local-models/`                   | Generated models (not in git)                    | GLB                                                                  |
| [`lambdas/api/`](lambdas/api/)           | Backend API (local + AWS)                        | FastAPI + uvicorn + AWS Lambda Web Adapter                           |
| [`infrastructure/`](infrastructure/)     | IaC                                              | Terraform AWS                                                        |
| [`scripts/`](scripts/)                   | Asset generators, CI parity, GitHub secrets sync | Python, Bash                                                         |
| [`docs/screenshots/`](docs/screenshots/) | Screenshots                                      |                                                                      |

## Setup

Requires Node 22, Python 3.12, uv and Terraform.

```bash
uv sync && uv run pre-commit install --hook-type pre-commit --hook-type pre-push
```

```bash
npm ci
```

Game, at http://localhost:3000:

```bash
npm run dev
```

API, at http://localhost:8000:

```bash
cd lambdas/api && pip install -r requirements.txt && uvicorn main:app --reload --port 8000
```

Infrastructure (fill in both copied files before planning):

```bash
cd infrastructure
cp terraform.tfvars.example terraform.tfvars
cp backend.hcl.example backend.hcl
terraform init -backend-config=backend.hcl
terraform plan
```

For the first API deploy, apply with `create_api_lambda = false`, push the image with the **Push API Lambda to ECR** action, then set it to `true` and apply again.

### Asset generators (optional)

Each needs its model checked out two levels above `scripts/`, with its own virtual environment, and a GPU.

```bash
../../moss-soundeffect/.venv/bin/python scripts/gen-audio.py
```

```bash
../../moss-soundeffect/.venv/bin/python scripts/gen-growls.py
```

```bash
../../qwen-voice/.venv/bin/python scripts/gen-voices.py
```

```bash
../../ACE-Step-1.5/.venv/bin/python scripts/gen-music.py
```

Models need the Auto3D server running (`../../Auto3D_Local/.venv/bin/auto3d serve`):

```bash
scripts/gen-village-assets.py models
```

## Environment variables

### Game (`public/.env.development`, `public/.env.production`)

| Env                                                              | Purpose                                                                                            |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `VITE_COGNITO_USER_POOL_ID` / `VITE_COGNITO_USER_POOL_CLIENT_ID` | Required for login                                                                                 |
| `VITE_COGNITO_REGION`                                            | Default `eu-west-2`                                                                                |
| `VITE_COGNITO_IDENTITY_POOL_ID`                                  | Optional                                                                                           |
| `VITE_S3_USER_PRIVATE_BUCKET`                                    | Optional Amplify Storage                                                                           |
| `VITE_API_BASE_URL`                                              | `http://localhost:8000` or the Lambda Function URL                                                 |
| `VITE_APP_BASENAME`                                              | Empty locally; `/dragonnest-replica` on GitHub Pages; `/dragonnest-replica/pr-<N>` for PR previews |
| `LOCAL_MODELS_DIR`                                               | Dev server only: folder of `*.glb` served before S3 (default `public/local-models`)                |

### API

| Env                                                    | Purpose                                     |
| ------------------------------------------------------ | ------------------------------------------- |
| `CORS_ALLOW_ORIGINS`                                   | Allowed origins; set by Terraform on Lambda |
| `COGNITO_USER_POOL_ID` / `COGNITO_USER_POOL_CLIENT_ID` | Set by Terraform on Lambda                  |

### Asset generators

| Env                    | Purpose                                 |
| ---------------------- | --------------------------------------- |
| `AUTO3D_DIR`           | Auto3D Local checkout                   |
| `ACE_DIR`              | ACE-Step 1.5 checkout                   |
| `CUDA_VISIBLE_DEVICES` | GPU for the audio scripts (default `1`) |

### GitHub Actions secrets

All names are listed in [`.github/.env.example`](.github/.env.example). Fill in a copy, then sync it:

```bash
bash scripts/sync-gh-secrets.sh -f .github/.env --all
```
