# Local Video Studio

A local-first, zero-database **Next.js (App Router, TypeScript)** application that automates two workflows end-to-end with zero interactive prompts:

1. **Render** short-form (`9:16`, `1:1`) and widescreen (`16:9`) MP4 videos from JSON templates using **Remotion** and local input JSON files.
2. **Upload & Schedule** rendered MP4 videos to YouTube via **YouTube Data API v3** resumable upload with silent OAuth2 refresh tokens and `publishAt` UTC scheduling.

## Architecture Constraints

- **No database** — templates, queues, logs, completed records, and failed records are stored as atomic JSON files on disk.
- **No login / OAuth UI** — all credentials and paths are loaded from environment variables (`.env` / `.env.local`).
- **Worker isolation** — Remotion bundling/rendering runs strictly inside `scripts/worker.ts` (never inside Next.js API routes). `POST /api/pipeline/run` spawns the worker out-of-process, and `next.config.ts` sets `serverExternalPackages: ["@remotion/renderer"]`.
- **No cloud dependencies** — everything executes locally on disk.

## Quick Start

```bash
pnpm install
cp .env.example .env.local
# Populate YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, and YOUTUBE_REFRESH_TOKEN to enable uploads

# Terminal 1 — Studio Dashboard UI
pnpm dev

# Terminal 2 — Standalone chokidar + Remotion + YouTube worker
pnpm worker
```

## Scripts

| Script | Description |
| --- | --- |
| `pnpm dev` | Starts the Next.js studio UI (`http://localhost:3000`) |
| `pnpm build` | Builds the production Next.js bundle |
| `pnpm lint` | Runs ESLint |
| `pnpm typecheck` | Runs TypeScript (`tsc --noEmit`) |
| `pnpm worker` | Starts the standalone `chokidar` pipeline worker (`scripts/worker.ts`) |

## Directory Layout

```text
├── .env.example
├── templates/
│   ├── registry.json            # Master index of all 10 preset + custom templates
│   ├── presets/                 # 10 predefined starter template JSON manifests
│   └── custom/                  # Custom templates saved from /templates/new
├── data/
│   ├── inbox/                   # Pending job JSON files (includes sample-job.json)
│   ├── processing/              # Currently running jobs
│   ├── completed/               # Finished job JSONs (enriched with outputVideoPath & youtubeUrl)
│   ├── failed/                  # Failed job JSONs (enriched with error message & stack trace)
│   └── outputs/                 # Rendered .mp4 files
├── scripts/
│   └── worker.ts                # Standalone Node.js worker (chokidar + Remotion + YouTube)
└── src/
    ├── app/                     # App Router pages & API routes
    ├── components/              # Dashboard, Job Composer, Template Builder & Remotion player
    ├── lib/                     # env, schemas, fs-store, notifications, renderer, youtube, pipeline
    └── remotion/                # Root.tsx & DynamicTemplateComposition.tsx
```

## Pages & API

- `/` — Live queue dashboard (`inbox` / `processing` / `completed` / `failed`), expandable logs/traces, template registry, and **Run Queue Now** trigger
- `/queue/new` — Job input feed UI with dynamic Zod validation, YouTube schedule picker, and live `@remotion/player` preview
- `/templates/new` — Custom template builder (`9:16`, `16:9`, `1:1`, dynamic fields, animated layers) with live `@remotion/player` preview
- `GET / POST /api/templates` — Read all templates or save a custom template to `templates/custom/` and `templates/registry.json`
- `GET / POST /api/queue` — Read live queue counts/jobs or write a validated job JSON to `data/inbox/`
- `POST /api/pipeline/run` — Trigger a one-shot run of `scripts/worker.ts --once` out-of-process
