# Copy Forward Filters — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a read-only "Copy Forward Filters" AG Grid section to the UI, backed by a new `copy_forward_config` SQLite table (local) / Databricks table (prod) and a new `GET /api/copy-forward-filters` endpoint.

**Architecture:** Backend stays a single file (`backend/main.py`) — the new table init and endpoint follow the same pattern as the existing `mock_data` / `/api/data` setup. Frontend extracts a new `CopyForwardFilters.jsx` component that owns its own data fetching and renders an AG Grid with a custom tag-pill cell renderer for the filter JSON column.

**Tech Stack:** Python 3.12 / FastAPI / SQLite / pytest + httpx (tests), React 19 / AG Grid Community 35 / axios

**Prerequisite:** This repo has no git history yet. Before Task 1, run:
```bash
cd /home/urthilak/operational-manager-app && git init && git add CLAUDE.md README.md Dockerfile backend/main.py backend/requirements.txt frontend/src/App.jsx frontend/src/main.jsx frontend/src/App.css frontend/src/index.css frontend/package.json frontend/vite.config.js frontend/index.html && git commit -m "chore: initial commit of existing codebase"
```

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Modify | `backend/main.py` | Add `copy_forward_config` table init + seed, add `/api/copy-forward-filters` route |
| Create | `backend/requirements-dev.txt` | Test dependencies: pytest, httpx |
| Create | `backend/test_main.py` | pytest tests for the new endpoint |
| Create | `frontend/src/CopyForwardFilters.jsx` | New standalone section component with AG Grid + tag renderer |
| Modify | `frontend/src/App.jsx` | Import and render `<CopyForwardFilters />` below existing grid |

---

## Task 1: Write Failing Backend Tests

**Files:**
- Create: `backend/requirements-dev.txt`
- Create: `backend/test_main.py`

- [ ] **Step 1: Create dev requirements file**

```
# backend/requirements-dev.txt
pytest
httpx
```

- [ ] **Step 2: Install dev dependencies**

```bash
source venv/bin/activate
pip install pytest httpx
```

Expected: installs successfully with no errors.

- [ ] **Step 3: Write the test file**

```python
# backend/test_main.py
import pytest
from fastapi.testclient import TestClient
from backend.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_get_copy_forward_filters_returns_200(client):
    response = client.get("/api/copy-forward-filters")
    assert response.status_code == 200


def test_get_copy_forward_filters_returns_list(client):
    response = client.get("/api/copy-forward-filters")
    assert isinstance(response.json(), list)


def test_get_copy_forward_filters_returns_three_rows(client):
    response = client.get("/api/copy-forward-filters")
    assert len(response.json()) == 3


def test_get_copy_forward_filters_row_shape(client):
    response = client.get("/api/copy-forward-filters")
    row = response.json()[0]
    assert set(row.keys()) == {"id", "filter", "created_by", "create_ts", "updated_by", "update_ts", "is_active"}


def test_get_copy_forward_filters_is_active_is_bool(client):
    response = client.get("/api/copy-forward-filters")
    for row in response.json():
        assert isinstance(row["is_active"], bool)


def test_get_copy_forward_filters_active_inactive_count(client):
    response = client.get("/api/copy-forward-filters")
    data = response.json()
    assert sum(1 for r in data if r["is_active"]) == 2
    assert sum(1 for r in data if not r["is_active"]) == 1
```

- [ ] **Step 4: Run tests and confirm they fail (red)**

```bash
source venv/bin/activate && pytest backend/test_main.py -v
```

Expected output (all 6 FAIL):
```
FAILED backend/test_main.py::test_get_copy_forward_filters_returns_200 - assert 404 == 200
FAILED backend/test_main.py::test_get_copy_forward_filters_returns_list - ...
...
6 failed
```

---

## Task 2: Implement Backend — Table + Endpoint

**Files:**
- Modify: `backend/main.py`

- [ ] **Step 1: Add `import uuid` at the top of `backend/main.py`**

The import block should become:

```python
import os
import sqlite3
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from databricks import sql
```

- [ ] **Step 2: Add `copy_forward_config` table creation and seed data inside `lifespan()`, immediately after the existing `local_db_conn.commit()` call**

Replace the lifespan body so the full function reads:

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    global local_db_conn

    if APP_ENV == "local":
        print("Starting in LOCAL mode: Initializing in-memory SQLite database...")
        # check_same_thread=False allows FastAPI's async workers to share this connection
        local_db_conn = sqlite3.connect(":memory:", check_same_thread=False)
        cursor = local_db_conn.cursor()

        # mock_data table for the existing /api/data endpoint
        cursor.execute("CREATE TABLE mock_data (id INT, name TEXT, status TEXT)")
        cursor.executemany(
            "INSERT INTO mock_data VALUES (?, ?, ?)",
            [
                (1, "Local Alice", "Active"),
                (2, "Local Bob", "Pending"),
                (3, "Local Charlie", "Inactive"),
            ],
        )

        # copy_forward_config table
        cursor.execute("""
            CREATE TABLE copy_forward_config (
                id TEXT PRIMARY KEY,
                filter VARCHAR(255),
                created_by VARCHAR(255),
                create_ts TIMESTAMP,
                updated_by VARCHAR(255),
                update_ts TIMESTAMP,
                is_active INTEGER
            )
        """)
        cursor.executemany(
            "INSERT INTO copy_forward_config VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                (str(uuid.uuid4()), '{"desk":"EMEA","books":["A","B"]}', "alice", "2025-01-10T09:00:00", "bob", "2025-03-05T14:22:00", 1),
                (str(uuid.uuid4()), '{"desk":"APAC","region":"ASIA","books":["X","Y","Z"]}', "carol", "2025-02-14T11:30:00", "carol", "2025-02-14T11:30:00", 0),
                (str(uuid.uuid4()), '{"desk":"AMER","books":["C"]}', "alice", "2025-03-01T08:15:00", "dave", "2025-04-20T16:45:00", 1),
            ],
        )
        local_db_conn.commit()
    else:
        print(f"Starting in {APP_ENV.upper()} mode: Will connect to Databricks.")

    yield  # This yields control back to FastAPI while the server runs

    # Clean up the local database on shutdown
    if local_db_conn:
        local_db_conn.close()
```

- [ ] **Step 3: Add the `/api/copy-forward-filters` route to `backend/main.py`, after the existing `/api/data` route**

```python
@app.get("/api/copy-forward-filters")
def get_copy_forward_filters():
    try:
        if APP_ENV == "local":
            cursor = local_db_conn.cursor()
            cursor.execute(
                "SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active FROM copy_forward_config"
            )
            rows = cursor.fetchall()
            return [
                {
                    "id": row[0],
                    "filter": row[1],
                    "created_by": row[2],
                    "create_ts": row[3],
                    "updated_by": row[4],
                    "update_ts": row[5],
                    "is_active": bool(row[6]),
                }
                for row in rows
            ]
        else:
            connection = sql.connect(
                server_hostname=os.getenv("DATABRICKS_SERVER_HOSTNAME"),
                http_path=os.getenv("DATABRICKS_HTTP_PATH"),
                access_token=os.getenv("DATABRICKS_TOKEN"),
            )
            cursor = connection.cursor()
            cursor.execute(
                "SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active"
                " FROM your_catalog.your_schema.copy_forward_config"
            )
            rows = cursor.fetchall()
            result = [
                {
                    "id": row.id,
                    "filter": row.filter,
                    "created_by": row.created_by,
                    "create_ts": str(row.create_ts),
                    "updated_by": row.updated_by,
                    "update_ts": str(row.update_ts),
                    "is_active": bool(row.is_active),
                }
                for row in rows
            ]
            cursor.close()
            connection.close()
            return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 4: Run the tests and confirm all pass (green)**

```bash
source venv/bin/activate && pytest backend/test_main.py -v
```

Expected output:
```
PASSED backend/test_main.py::test_get_copy_forward_filters_returns_200
PASSED backend/test_main.py::test_get_copy_forward_filters_returns_list
PASSED backend/test_main.py::test_get_copy_forward_filters_returns_three_rows
PASSED backend/test_main.py::test_get_copy_forward_filters_row_shape
PASSED backend/test_main.py::test_get_copy_forward_filters_is_active_is_bool
PASSED backend/test_main.py::test_get_copy_forward_filters_active_inactive_count
6 passed
```

- [ ] **Step 5: Commit backend changes**

```bash
git add backend/main.py backend/test_main.py backend/requirements-dev.txt
git commit -m "feat: add copy_forward_config table and GET /api/copy-forward-filters endpoint"
```

---

## Task 3: Create CopyForwardFilters.jsx

**Files:**
- Create: `frontend/src/CopyForwardFilters.jsx`

- [ ] **Step 1: Create the component file**

```jsx
// frontend/src/CopyForwardFilters.jsx
import { useState, useEffect } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

function FilterTagsRenderer({ value, data }) {
  try {
    const filter = JSON.parse(value);
    const tagStyle = data.is_active
      ? { background: '#1a3a5c', color: '#7eb8f7' }
      : { background: '#3a1e1e', color: '#f08080' };

    return (
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px 0' }}>
        {Object.entries(filter).map(([key, val]) => (
          <span
            key={key}
            style={{ ...tagStyle, padding: '2px 6px', borderRadius: '3px', fontSize: '11px' }}
          >
            {key}: {Array.isArray(val) ? val.join(', ') : val}
          </span>
        ))}
      </div>
    );
  } catch {
    return <span>{value}</span>;
  }
}

function ActiveRenderer({ value }) {
  return value
    ? <span style={{ color: '#4caf50', fontWeight: 600 }}>✓ Yes</span>
    : <span style={{ color: '#f44336' }}>✗ No</span>;
}

const columnDefs = [
  { field: 'id', headerName: 'ID', width: 280 },
  { field: 'filter', headerName: 'Filter', flex: 1, cellRenderer: FilterTagsRenderer },
  { field: 'is_active', headerName: 'Active', width: 90, cellRenderer: ActiveRenderer },
  { field: 'created_by', headerName: 'Created By', width: 120 },
  { field: 'create_ts', headerName: 'Created', width: 170 },
  { field: 'updated_by', headerName: 'Updated By', width: 120 },
  { field: 'update_ts', headerName: 'Updated', width: 170 },
];

function CopyForwardFilters() {
  const [rowData, setRowData] = useState([]);

  useEffect(() => {
    axios.get('/api/copy-forward-filters')
      .then(response => setRowData(response.data))
      .catch(error => console.error('Error fetching copy-forward filters:', error));
  }, []);

  const getRowStyle = (params) => {
    if (!params.data.is_active) return { opacity: 0.65 };
    return null;
  };

  return (
    <div style={{ marginTop: '32px' }}>
      <h2>Copy Forward Filters</h2>
      <div className="ag-theme-alpine" style={{ height: 300, width: '100%' }}>
        <AgGridReact
          rowData={rowData}
          columnDefs={columnDefs}
          rowHeight={52}
          getRowStyle={getRowStyle}
        />
      </div>
    </div>
  );
}

export default CopyForwardFilters;
```

---

## Task 4: Update App.jsx and Verify

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Update `frontend/src/App.jsx` to import and render the new component**

Replace the entire file contents with:

```jsx
import { useState, useEffect } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import CopyForwardFilters from './CopyForwardFilters';

function App() {
  const [rowData, setRowData] = useState([]);

  const columnDefs = [
    { field: 'id', headerName: 'ID' },
    { field: 'name', headerName: 'Name' },
    { field: 'status', headerName: 'Status' },
  ];

  useEffect(() => {
    axios.get('/api/data')
      .then(response => setRowData(response.data))
      .catch(error => console.error("Error fetching data:", error));
  }, []);

  return (
    <div style={{ padding: '16px' }}>
      <div className="ag-theme-alpine" style={{ height: 200, width: 600 }}>
        <h2>Databricks Dashboard</h2>
        <AgGridReact rowData={rowData} columnDefs={columnDefs} />
      </div>
      <CopyForwardFilters />
    </div>
  );
}

export default App;
```

- [ ] **Step 2: Start the backend (terminal 1)**

```bash
source venv/bin/activate && uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Expected: server starts, prints `Starting in LOCAL mode: Initializing in-memory SQLite database...`

- [ ] **Step 3: Start the frontend dev server (terminal 2)**

```bash
cd frontend && npm run dev
```

Expected: Vite starts at `http://localhost:5173`

- [ ] **Step 4: Open `http://localhost:5173` and verify**

Check:
- "Databricks Dashboard" grid shows 3 rows (Alice, Bob, Charlie) — existing functionality intact
- "Copy Forward Filters" section appears below with 3 rows
- Row with APAC desk is dimmed (inactive, `is_active: false`)
- Active rows show blue pills; inactive row shows red pills
- Active column shows `✓ Yes` / `✗ No` correctly

- [ ] **Step 5: Commit frontend changes**

```bash
git add frontend/src/CopyForwardFilters.jsx frontend/src/App.jsx
git commit -m "feat: add CopyForwardFilters component with AG Grid and tag-pill renderer"
```
