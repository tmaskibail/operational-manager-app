# Gemini Mandates - Operational Manager App

This file defines the foundational mandates and standards for the Operational Manager App. These instructions take absolute precedence over general workflows.

## Project Architecture
- **Frontend:** React (Vite) with Material UI (MUI) and Material React Table (MRT).
- **Frontend Directory Structure:** Feature Suite-based modular architecture:
  - `src/features/Anomaly/`: All anomaly detection and materiality logic.
  - `src/features/CopyForward/`: Propagation rules and filter management.
  - `src/pages/`: Page-level components (e.g., `Dashboard.jsx`).
  - `src/components/common/`: Shared themes and table configurations.
- **Backend:** FastAPI (Python 3.12).
- **Database:** SQLite (In-Memory for local) / Databricks (Production).
- **Data Volume:** Optimized for high-volume (1.2M+ records) with server-side pagination.

## Development Standards

### General
- **Surgical Updates:** Always aim for the most precise change possible.
- **Validation:** Every change must be verified via existing or new tests (Pytest/Vitest).
- **Documentation:** Keep `README.md` and inline documentation updated.

### Backend (FastAPI)
- **Typing:** Strict use of Pydantic models for request/response validation.
- **Security:** Use `ALLOWED_COLUMNS` whitelist for all dynamic SQL query construction.
- **Performance:** Ensure all high-volume endpoints use server-side pagination and filtering.
- **Tests:** Use `./venv/bin/pytest backend/test_main.py`.

### Frontend (React)
- **Styling:** Adhere to the dark enterprise palette (`#0a0a16`) using MUI.
- **Tables:** Use `material-react-table`. Always use `manualPagination` for large datasets.
- **Organization:** Keep business logic encapsulated within feature directories.
- **Tests:** Use `npx vitest run` in the `frontend` directory.

## Workflow Mandates
- **Inquiry vs Directive:** Distinguish clearly between research and implementation.
- **Performance:** Any new data view must support high-volume records without UI lag.
- **Security:** Never log or commit credentials or `.env` files.
