# Place-U — College Placement Preparation & AI Readiness Engine

Production-grade full-stack SaaS platform tracking **5 coding platforms** (LeetCode, Codeforces, CodeChef, HackerRank, GitHub), **CS Fundamentals** (DBMS/OS/CN/OOP), **Aptitude Analytics**, **SuperMemo SM-2 Spaced Repetition**, and **AI Company Readiness** powered by quantized ONNX embeddings + PostgreSQL `pgvector`.

## Quick Start (1-Command Docker Compose)

```bash
cp backend/.env.example backend/.env
docker compose up -d --build
```

Services started:
- **Frontend (Next.js 15 Standalone):** `http://localhost:3000`
- **Backend API (FastAPI):** `http://localhost:8000` (`GET /api/v1/health`, `/docs`)
- **ARQ Worker:** Async 5-platform scraper & AI job processor
- **PostgreSQL 16 (`pgvector`)** & **Redis 7**

Apply migrations and seed the 15 company `pgvector` benchmarks:
```bash
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.scripts.seed_benchmarks
```

## Local Development (`Makefile`)

| Command | Action |
| --- | --- |
| `make up` / `make down` | Start / stop Docker Compose services |
| `make migrate` | Apply Alembic migrations (`uv run alembic upgrade head`) |
| `make gen-types` | Regenerate `frontend/src/api/schema.d.ts` from FastAPI `/openapi.json` |
| `make lint` | Run `ruff` (backend) + `tsc --noEmit` & `eslint` (frontend) |
| `make test-be` | Run backend `pytest` suite |
| `make test-fe` | Run frontend `Vitest` unit tests |

## Environment Variables (`backend/.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `ENV` | `development` | `development` \| `staging` \| `production` (enforces fail-fast security checks) |
| `DATABASE_URL` | `postgresql+asyncpg://...` | Async PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379/0` | Redis cache, sync cooldowns, and ARQ queue |
| `SECRET_KEY` | *(required in prod)* | 64-char hex signing secret (`openssl rand -hex 32`) |
| `COOKIE_SECURE` | `false` | Must be `true` in production HTTPS |
| `SYNC_COOLDOWN_SECONDS` | `600` | Per-user cooldown between manual platform syncs |
| `GITHUB_TOKEN` | *(optional)* | Raises GitHub REST rate limit to 5,000 req/hr |
| `LLM_PROVIDER` | `none` | `none` \| `openai` \| `gemini` \| `groq` \| `ollama` |
| `HF_OFFLINE_FALLBACK` | `true` | Deterministic offline fallback when ONNX weights cannot be fetched |

## Production Deployment Guide

- **Frontend (Vercel):** Deploy `frontend/` with `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`.
- **Backend + Worker (Railway / Render / Fly.io):** Deploy `backend/Dockerfile` twice—API service running the default Gunicorn/Uvicorn command and Worker service overriding CMD to `arq app.workers.arq_worker.WorkerSettings`. Provision managed PostgreSQL 16 with `pgvector` and managed Redis 7, set `ENV=production`, `COOKIE_SECURE=true`, and a 64-char `SECRET_KEY`.

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [AI & Mathematical Model Architecture](docs/AI_MODEL_ARCHITECTURE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Engineering Decisions](docs/DECISIONS.md)
