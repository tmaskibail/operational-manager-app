# Claude Instructions - Operational Manager App

Operational guidelines for coding assistants working on the project.

## Technical Environment
- **Runtime:** Python 3.12, Node.js (Latest LTS)
- **Frameworks:** FastAPI, React (Vite), Material UI (MUI), Material React Table (MRT)
- **Testing:** Pytest (Backend), Vitest + React Testing Library (Frontend)

## Project Structure
- `frontend/src/features/`: Encapsulated features (Anomaly, CopyForward).
- `frontend/src/pages/`: Main page layouts.
- `frontend/src/components/common/`: Shared styles/configs.
- `backend/`: FastAPI source and tests.

## Critical Constraints
- **Data Volume:** The system manages 1.2M+ financial records. Use `manualPagination` in MRT.
- **SQL Security:** All dynamic SQL must be sanitized against the `ALLOWED_COLUMNS` whitelist in `backend/main.py`.
- **Styling:** Adhere to the Dark Enterprise Theme.
- **Modularity:** Keep feature-specific logic within its own directory in `src/features/`.

## Common Commands
- **Backend Tests:** `./venv/bin/pytest backend/test_main.py`
- **Frontend Tests:** `cd frontend && npx vitest run`
- **Local Dev (Backend):** `uvicorn backend.main:app --reload`
- **Local Dev (Frontend):** `cd frontend && npm run dev`
