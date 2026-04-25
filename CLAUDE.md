# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture Overview

This is a fullstack dashboard app with a React frontend and FastAPI backend. The backend serves both the API and the compiled React static files in production.

- **`backend/main.py`** — Single-file FastAPI app. Toggles between an in-memory SQLite database (local dev) and Databricks SQL (prod) based on the `APP_ENV` env var. Mounts the built React `frontend/dist/` at `/` for production serving.
- **`frontend/src/App.jsx`** — Single-component React app that fetches from `/api/data` and renders results in an AG Grid table.
- **`frontend/vite.config.js`** — Vite dev server proxies `/api/*` to `http://localhost:8000`, so the frontend can call the backend during local development without CORS issues.

## Environment Modes

The backend behavior is controlled by `APP_ENV`:

| `APP_ENV` | Data source |
|-----------|-------------|
| `local` (default) | In-memory SQLite with mock data |
| `prod` | Databricks SQL (requires credentials) |

Prod credentials needed: `DATABRICKS_SERVER_HOSTNAME`, `DATABRICKS_HTTP_PATH`, `DATABRICKS_TOKEN`.

## Development Commands

**Backend** (run from repo root, with venv activated):
```bash
source venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

**Frontend** (run from `frontend/` in a separate terminal):
```bash
cd frontend
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # outputs to frontend/dist/
npm run lint     # eslint check
```

**Docker** (builds frontend, packages everything into one container):
```bash
docker build -t operational-manager-app .
docker run -p 8000:8000 operational-manager-app
```

## Key Patterns

- The Databricks query target (`your_catalog.your_schema.your_table`) in `backend/main.py:71` is a placeholder — replace with the real table path when wiring up prod.
- The SQLite connection uses `check_same_thread=False` (`main.py:22`) to allow FastAPI's async workers to share a single connection; this is intentional for local dev only.
- In production (Docker), FastAPI serves the compiled React bundle via `StaticFiles` — there is no separate frontend server.
