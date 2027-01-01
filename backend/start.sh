#!/bin/sh
set -e

alembic upgrade head
python -m app.scripts.seed_benchmarks
exec gunicorn -k uvicorn.workers.UvicornWorker app.main:app \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers 1 \
  --graceful-timeout 30
