# Operational Manager App

A high-performance enterprise dashboard for data integrity governance, featuring automated anomaly detection and filter management.

## Tech Stack
- **Frontend:** React (Vite), Material UI (MUI), Material React Table (MRT)
- **Backend:** FastAPI (Python 3.12)
- **Storage:** SQLite (Local) / Databricks SQL (Production)
- **Scale:** Performance-tested with 1.2M+ records using server-side pagination.

## Project Structure
The frontend follows a **Feature Suite** architecture:
- `src/features/Anomaly/`: Summaries, high-volume break tables, and materiality settings.
- `src/features/CopyForward/`: Distribution and propagation rule management.
- `src/pages/`: Main application shell and routing.

## Local Development

### 1. Backend Setup
```bash
# Create and activate a Python virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt
pip install -r backend/requirements-dev.txt

# Start the FastAPI server
uvicorn backend.main:app --reload
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## Testing

### Backend
```bash
./venv/bin/pytest backend/test_main.py
```

### Frontend
```bash
cd frontend
npx vitest run
```

## Key Features
- **Anomaly Discovery:** Automated statistical checks across 1.2M+ historical data points.
- **Workflow Automation:** Propagation rules to distribute filters to downstream systems.
- **Role-Based Identity:** Integrated session management and user profile rendering.
- **High-Density UI:** Modular enterprise dashboard with specialized dark-mode styling.
