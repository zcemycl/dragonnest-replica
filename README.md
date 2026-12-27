# DragonNest Replica

| | | |
| --- | --- | --- |
| ![Cleric](docs/screenshots/image.png) | ![Saint Cross](<docs/screenshots/Screenshot 2026-12-25 161205.png>) | ![Goblins](docs/screenshots/monsters-goblins.png) |
| ![Pigs](docs/screenshots/monsters-pigs.png) | ![Ox boss](docs/screenshots/monsters-ox.png) | ![Cleric](<docs/screenshots/Screenshot 2026-12-25 163031.png>) |

## Layout

| Path | Role | Stack |
|------|------|--------|
| [`public/`](public/) | Static SPA (npm workspace) | Vite + React 19 + TypeScript + Tailwind + Amplify Cognito |
| [`lambdas/api/`](lambdas/api/) | Backend API (local + AWS) | FastAPI + uvicorn + AWS Lambda Web Adapter |
| [`infrastructure/`](infrastructure/) | IaC | Terraform AWS; reuses existing VPC/subnets |
| [`scripts/`](scripts/) | CI parity and GitHub secrets sync | Bash |

The SPA is the Awakening Arena UI. Terraform provisions Cognito and the API Lambda. Env samples are not filled in yet.

## Setup

```bash
uv sync
uv run pre-commit install --hook-type pre-commit --hook-type pre-push
npm ci
```

Requires Node 22, Python 3.12, uv, and Terraform.

## `public/` — SPA

GitHub Pages SPA. Character GLBs load from `leo-leung-dn-vibe-test-christmas` `models/`; VFX kit and WebPs load from `assets/`; lobby audio loads from `audio/`. Those binaries are not stored in git.

```bash
npm run dev          # → http://localhost:3000 (basename empty locally)
npm run lint && npm run prettier:lint && npm run build
```

| Env | Purpose |
|-----|---------|
| `VITE_COGNITO_USER_POOL_ID` / `…_CLIENT_ID` | Required for login |
| `VITE_COGNITO_REGION` | Default `eu-west-2` |
| `VITE_COGNITO_IDENTITY_POOL_ID` | Optional |
| `VITE_S3_USER_PRIVATE_BUCKET` | Optional Amplify Storage |
| `VITE_API_BASE_URL` | Local `http://localhost:8000` or Lambda Function URL |
| `VITE_APP_BASENAME` | Empty locally; `/dragonnest-replica` on production Pages; `/dragonnest-replica/pr-<N>` for PR previews |
| `LOCAL_MODELS_DIR` | Dev server only: serves `models/*.glb` from this folder before S3 (a fresh export) |

**Production:** CI builds with repo secrets and deploys `public/dist` → `gh-pages` root on push to `main` / `workflow_dispatch` (`clean-exclude: pr-*`). Repo Settings → Pages → branch `gh-pages` / `/ (root)`.

**PR previews:** `.github/workflows/pages-preview.yml` deploys each open PR to `gh-pages/pr-<N>/` (URL `…/dragonnest-replica/pr-<N>/`), comments the link on the PR, and deletes that folder when the PR is closed or merged.

## `lambdas/api/` — FastAPI (local + Lambda)

Flat package layout (`main.py` + `routers/` / `agents/` / `models/` / …). Same image runs locally and on AWS via Lambda Web Adapter + uvicorn. Cognito JWT helper: `auth.py`. Health: `GET /health`.

```bash
cd lambdas/api
cp .env.sample .env   # Cognito pool/client IDs (same as SPA, no VITE_)
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Point the SPA at the local API: `VITE_API_BASE_URL=http://localhost:8000` in `public/.env.development`.

**AWS**

1. `terraform apply` with `create_api_lambda = false` (creates ECR + IAM).
2. Push image: Actions → **Push API Lambda to ECR** (builds `linux/amd64` with `--provenance=false`).
3. Set `create_api_lambda = true`, `terraform apply` → Function URL.
4. Copy `api_function_url` → `VITE_API_BASE_URL`.
5. Later pushes update the function in place.

CI secrets: `ECR_REGISTRY`, `LAMBDA_API_ECR_REPOSITORY`, `LAMBDA_API_FUNCTION_NAME` (see [`.github/.env.example`](.github/.env.example)).

## `infrastructure/` — Terraform

Cognito plus API Lambda (ECR, Function URL). Optional existing VPC/subnets; does not create networking. Remote state is S3 (+ DynamoDB lock).

```bash
cd infrastructure
cp terraform.tfvars.example terraform.tfvars   # vpc_id + private_subnet_ids optional
cp backend.hcl.example backend.hcl             # set bucket + lock table
terraform init -backend-config=backend.hcl
terraform plan
```

**GitHub Actions (`infrastructure`):** plans on PR / push to `main` when `infrastructure/**` changes (targets `dev`). Manual run: Actions → **infrastructure** → pick environment (`dev` / `staging` / `prod`); leave **Confirm apply** unchecked to plan only, tick it to apply.

After apply, copy Cognito / API outputs into `.github/.env` (or `public/.env.development`) and sync secrets:

```bash
# cognito_user_pool_id → VITE_COGNITO_USER_POOL_ID
# cognito_user_pool_client_id → VITE_COGNITO_USER_POOL_CLIENT_ID
# cognito_identity_pool_id → VITE_COGNITO_IDENTITY_POOL_ID
# cognito_region → VITE_COGNITO_REGION
# user_private_bucket_name → VITE_S3_USER_PRIVATE_BUCKET
# api_function_url → VITE_API_BASE_URL
# api_ecr_repository_name → LAMBDA_API_ECR_REPOSITORY
# api_lambda_function_name → LAMBDA_API_FUNCTION_NAME
# ECR_REGISTRY = <account>.dkr.ecr.<region>.amazonaws.com
bash scripts/sync-gh-secrets.sh -f .github/.env \
  VITE_COGNITO_USER_POOL_ID \
  VITE_COGNITO_USER_POOL_CLIENT_ID \
  VITE_COGNITO_IDENTITY_POOL_ID \
  VITE_COGNITO_REGION \
  VITE_S3_USER_PRIVATE_BUCKET \
  VITE_API_BASE_URL \
  ECR_REGISTRY \
  LAMBDA_API_ECR_REPOSITORY \
  LAMBDA_API_FUNCTION_NAME
```

## Root tooling

```bash
uv sync && uv run pre-commit install --hook-type pre-commit --hook-type pre-push
./scripts/ci-precommit.sh            # same suite as CI pre-commit job
bash scripts/check-gh-secrets-example.sh
```

| Check | Pre-commit | GitHub Actions |
|-------|------------|----------------|
| Python format/lint | black, isort, flake8 | `pre-commit` |
| Workflow secrets allowlist | `github-secrets-example` | `github-secrets-example` |
| TypeScript / React | eslint, prettier | `frontend-lint` + `frontend` (build → gh-pages) + `pages-preview` (PR) |
| Terraform | fmt + validate | `terraform` (CI) + `infrastructure` (auto plan; apply via `confirm_deploy`) |
| Lambda API | flake8 via pre-commit | compile + import; `push-lambda-api.yml` → ECR + update |

## GitHub Actions secrets

Canonical allowlist: [`.github/.env.example`](.github/.env.example). Every `secrets.NAME` in `.github/workflows` must appear there.

```bash
mkdir -p ~/.config/gh-secrets
cp .github/.env.example ~/.config/gh-secrets/common.env
# edit common.env with real values

bash scripts/sync-gh-secrets.sh --all
bash scripts/sync-gh-secrets.sh VITE_COGNITO_USER_POOL_ID
bash scripts/sync-gh-secrets.sh -R owner/repo -f /path/to.env --all
```

Default local file: `$GH_SECRETS_ENV_FILE` or `~/.config/gh-secrets/common.env`.
