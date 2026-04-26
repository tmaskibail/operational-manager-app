# Copy Forward Filters Create & Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Create and Update functionality to the Copy Forward Filters section, remove the Databricks Dashboard UI section, and introduce a per-field chip-input modal for editing filter JSON.

**Architecture:** Backend gains three new endpoints (GET /api/filter-fields, POST /api/copy-forward-filters, PUT /api/copy-forward-filters/{id}) following the existing env-toggle pattern. Frontend replaces App.jsx's dashboard section with a simplified shell, updates CopyForwardFilters.jsx with a button and Actions column, and adds a new FilterModal.jsx with a chip-input builder.

**Tech Stack:** Python 3.12 / FastAPI / Pydantic / SQLite (local) / Databricks (prod) / pytest / React 19 / AG Grid Community 35 / axios

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Modify | `backend/main.py` | Add imports, Pydantic models, 3 new endpoints |
| Modify | `backend/test_main.py` | Add tests for all 3 new endpoints |
| Modify | `frontend/src/App.jsx` | Remove dashboard section; render only `<CopyForwardFilters />` |
| Modify | `frontend/src/CopyForwardFilters.jsx` | Add modal state, `+ Create` button, Actions column, `context` prop |
| Create | `frontend/src/FilterModal.jsx` | Modal with chip builder, live JSON preview, POST/PUT submission |

---

## Task 1: Backend — Pydantic Models + GET /api/filter-fields

**Files:**
- Modify: `backend/main.py`
- Modify: `backend/test_main.py`

- [ ] **Step 1: Add failing tests for GET /api/filter-fields**

Append to `backend/test_main.py`:

```python
def test_get_filter_fields_returns_200(client):
    response = client.get("/api/filter-fields")
    assert response.status_code == 200


def test_get_filter_fields_has_fields_list(client):
    response = client.get("/api/filter-fields")
    data = response.json()
    assert "fields" in data
    assert isinstance(data["fields"], list)
    assert len(data["fields"]) > 0


def test_get_filter_fields_contains_desk(client):
    response = client.get("/api/filter-fields")
    assert "desk" in response.json()["fields"]
```

- [ ] **Step 2: Run tests to confirm they fail (red)**

```bash
cd /home/urthilak/operational-manager-app && source venv/bin/activate && pytest backend/test_main.py::test_get_filter_fields_returns_200 backend/test_main.py::test_get_filter_fields_has_fields_list backend/test_main.py::test_get_filter_fields_contains_desk -v
```

Expected: 3 FAILED (404).

- [ ] **Step 3: Add imports and Pydantic models to `backend/main.py`**

Replace the import block at the top of `backend/main.py` with:

```python
import json
import os
import sqlite3
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from databricks import sql
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
```

Then add the following immediately after the `local_db_conn = None` line (before the `lifespan` function):

```python
# --- Pydantic models ---

class FilterFieldsConfig(BaseModel):
    fields: list[str]

class CopyForwardFilterCreate(BaseModel):
    filter: dict
    is_active: bool

class CopyForwardFilterUpdate(BaseModel):
    filter: Optional[dict] = None
    is_active: Optional[bool] = None

# Single source of truth for available filter fields
FILTER_FIELDS = FilterFieldsConfig(fields=["desk", "currency", "books", "region"])
```

- [ ] **Step 4: Add the GET /api/filter-fields endpoint**

Add this after the existing `@app.get("/api/data")` route in `backend/main.py`:

```python
@app.get("/api/filter-fields")
def get_filter_fields():
    return FILTER_FIELDS
```

- [ ] **Step 5: Run tests to confirm they pass (green)**

```bash
source venv/bin/activate && pytest backend/test_main.py::test_get_filter_fields_returns_200 backend/test_main.py::test_get_filter_fields_has_fields_list backend/test_main.py::test_get_filter_fields_contains_desk -v
```

Expected: 3 PASSED.

- [ ] **Step 6: Run full suite to confirm no regressions**

```bash
source venv/bin/activate && pytest backend/test_main.py -v
```

Expected: all existing 6 tests + 3 new = 9 PASSED.

- [ ] **Step 7: Commit**

```bash
git add backend/main.py backend/test_main.py
git commit -m "feat: add FilterFieldsConfig Pydantic models and GET /api/filter-fields endpoint"
```

---

## Task 2: Backend — POST /api/copy-forward-filters

**Files:**
- Modify: `backend/main.py`
- Modify: `backend/test_main.py`

- [ ] **Step 1: Add failing tests for POST**

Append to `backend/test_main.py`:

```python
def test_post_copy_forward_filter_returns_201(client):
    response = client.post("/api/copy-forward-filters", json={"filter": {"desk": ["EMEA"]}, "is_active": True})
    assert response.status_code == 201


def test_post_copy_forward_filter_returns_full_record(client):
    response = client.post("/api/copy-forward-filters", json={"filter": {"desk": ["EMEA"]}, "is_active": True})
    data = response.json()
    assert set(data.keys()) == {"id", "filter", "created_by", "create_ts", "updated_by", "update_ts", "is_active"}


def test_post_copy_forward_filter_sets_system_audit_fields(client):
    response = client.post("/api/copy-forward-filters", json={"filter": {"desk": ["EMEA"]}, "is_active": False})
    data = response.json()
    assert data["created_by"] == "system"
    assert data["updated_by"] == "system"
    assert data["is_active"] is False


def test_post_copy_forward_filter_stores_filter_as_json_string(client):
    payload_filter = {"desk": ["EMEA"], "currency": ["USD"]}
    response = client.post("/api/copy-forward-filters", json={"filter": payload_filter, "is_active": True})
    data = response.json()
    assert json.loads(data["filter"]) == payload_filter


def test_post_copy_forward_filter_increments_row_count(client):
    initial_count = len(client.get("/api/copy-forward-filters").json())
    client.post("/api/copy-forward-filters", json={"filter": {"desk": ["TEST"]}, "is_active": True})
    assert len(client.get("/api/copy-forward-filters").json()) == initial_count + 1
```

Also add `import json` at the top of `backend/test_main.py` (below the existing imports):

```python
import json
import pytest
from fastapi.testclient import TestClient
from backend.main import app
```

- [ ] **Step 2: Run tests to confirm they fail (red)**

```bash
source venv/bin/activate && pytest backend/test_main.py::test_post_copy_forward_filter_returns_201 -v
```

Expected: FAILED (405 Method Not Allowed — endpoint doesn't exist yet).

- [ ] **Step 3: Implement POST /api/copy-forward-filters**

Add after the `@app.get("/api/filter-fields")` route in `backend/main.py`:

```python
@app.post("/api/copy-forward-filters", status_code=201)
def create_copy_forward_filter(body: CopyForwardFilterCreate):
    try:
        new_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        filter_json = json.dumps(body.filter)

        if APP_ENV == "local":
            cursor = local_db_conn.cursor()
            cursor.execute(
                "INSERT INTO copy_forward_config VALUES (?, ?, ?, ?, ?, ?, ?)",
                (new_id, filter_json, "system", now, "system", now, int(body.is_active)),
            )
            local_db_conn.commit()
            cursor.execute(
                "SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active"
                " FROM copy_forward_config WHERE id = ?",
                (new_id,),
            )
            row = cursor.fetchone()
            return {
                "id": row[0], "filter": row[1], "created_by": row[2],
                "create_ts": row[3], "updated_by": row[4], "update_ts": row[5],
                "is_active": bool(row[6]),
            }
        else:
            connection = sql.connect(
                server_hostname=os.getenv("DATABRICKS_SERVER_HOSTNAME"),
                http_path=os.getenv("DATABRICKS_HTTP_PATH"),
                access_token=os.getenv("DATABRICKS_TOKEN"),
            )
            cursor = connection.cursor()
            cursor.execute(
                "INSERT INTO your_catalog.your_schema.copy_forward_config VALUES (%s, %s, %s, %s, %s, %s, %s)",
                (new_id, filter_json, "system", now, "system", now, int(body.is_active)),
            )
            cursor.execute(
                "SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active"
                " FROM your_catalog.your_schema.copy_forward_config WHERE id = %s",
                (new_id,),
            )
            row = cursor.fetchone()
            result = {
                "id": row.id, "filter": row.filter, "created_by": row.created_by,
                "create_ts": str(row.create_ts), "updated_by": row.updated_by,
                "update_ts": str(row.update_ts), "is_active": bool(row.is_active),
            }
            cursor.close()
            connection.close()
            return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 4: Run tests to confirm they pass (green)**

```bash
source venv/bin/activate && pytest backend/test_main.py -k "post_copy_forward" -v
```

Expected: 5 PASSED.

- [ ] **Step 5: Run full suite**

```bash
source venv/bin/activate && pytest backend/test_main.py -v
```

Expected: 14 PASSED.

- [ ] **Step 6: Commit**

```bash
git add backend/main.py backend/test_main.py
git commit -m "feat: add POST /api/copy-forward-filters endpoint"
```

---

## Task 3: Backend — PUT /api/copy-forward-filters/{id}

**Files:**
- Modify: `backend/main.py`
- Modify: `backend/test_main.py`

- [ ] **Step 1: Add failing tests for PUT**

Append to `backend/test_main.py`:

```python
def test_put_copy_forward_filter_returns_200(client):
    record_id = client.get("/api/copy-forward-filters").json()[0]["id"]
    response = client.put(f"/api/copy-forward-filters/{record_id}", json={"is_active": False})
    assert response.status_code == 200


def test_put_copy_forward_filter_updates_is_active(client):
    records = client.get("/api/copy-forward-filters").json()
    record_id = records[0]["id"]
    original = records[0]["is_active"]
    data = client.put(f"/api/copy-forward-filters/{record_id}", json={"is_active": not original}).json()
    assert data["is_active"] == (not original)


def test_put_copy_forward_filter_updates_filter(client):
    record_id = client.get("/api/copy-forward-filters").json()[0]["id"]
    new_filter = {"desk": ["NEW"], "currency": ["GBP"]}
    data = client.put(f"/api/copy-forward-filters/{record_id}", json={"filter": new_filter}).json()
    assert json.loads(data["filter"]) == new_filter


def test_put_copy_forward_filter_partial_preserves_unchanged_fields(client):
    records = client.get("/api/copy-forward-filters").json()
    record_id = records[0]["id"]
    original_filter = records[0]["filter"]
    # Update only is_active — filter must be unchanged
    data = client.put(f"/api/copy-forward-filters/{record_id}", json={"is_active": False}).json()
    assert data["filter"] == original_filter


def test_put_copy_forward_filter_sets_updated_by_system(client):
    record_id = client.get("/api/copy-forward-filters").json()[0]["id"]
    data = client.put(f"/api/copy-forward-filters/{record_id}", json={"is_active": True}).json()
    assert data["updated_by"] == "system"


def test_put_copy_forward_filter_returns_404_for_unknown_id(client):
    response = client.put("/api/copy-forward-filters/nonexistent-uuid", json={"is_active": True})
    assert response.status_code == 404


def test_put_copy_forward_filter_returns_400_for_empty_body(client):
    record_id = client.get("/api/copy-forward-filters").json()[0]["id"]
    response = client.put(f"/api/copy-forward-filters/{record_id}", json={})
    assert response.status_code == 400
```

- [ ] **Step 2: Run tests to confirm they fail (red)**

```bash
source venv/bin/activate && pytest backend/test_main.py::test_put_copy_forward_filter_returns_200 -v
```

Expected: FAILED (405).

- [ ] **Step 3: Implement PUT /api/copy-forward-filters/{record_id}**

Add after the `@app.post("/api/copy-forward-filters")` route in `backend/main.py`:

```python
@app.put("/api/copy-forward-filters/{record_id}")
def update_copy_forward_filter(record_id: str, body: CopyForwardFilterUpdate):
    if body.filter is None and body.is_active is None:
        raise HTTPException(status_code=400, detail="At least one field (filter or is_active) must be provided")

    now = datetime.now(timezone.utc).isoformat()

    try:
        if APP_ENV == "local":
            cursor = local_db_conn.cursor()
            cursor.execute("SELECT id FROM copy_forward_config WHERE id = ?", (record_id,))
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail=f"Record {record_id} not found")

            if body.filter is not None:
                cursor.execute(
                    "UPDATE copy_forward_config SET filter = ?, updated_by = ?, update_ts = ? WHERE id = ?",
                    (json.dumps(body.filter), "system", now, record_id),
                )
            if body.is_active is not None:
                cursor.execute(
                    "UPDATE copy_forward_config SET is_active = ?, updated_by = ?, update_ts = ? WHERE id = ?",
                    (int(body.is_active), "system", now, record_id),
                )
            local_db_conn.commit()

            cursor.execute(
                "SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active"
                " FROM copy_forward_config WHERE id = ?",
                (record_id,),
            )
            row = cursor.fetchone()
            return {
                "id": row[0], "filter": row[1], "created_by": row[2],
                "create_ts": row[3], "updated_by": row[4], "update_ts": row[5],
                "is_active": bool(row[6]),
            }
        else:
            connection = sql.connect(
                server_hostname=os.getenv("DATABRICKS_SERVER_HOSTNAME"),
                http_path=os.getenv("DATABRICKS_HTTP_PATH"),
                access_token=os.getenv("DATABRICKS_TOKEN"),
            )
            cursor = connection.cursor()
            cursor.execute(
                "SELECT id FROM your_catalog.your_schema.copy_forward_config WHERE id = %s",
                (record_id,),
            )
            if cursor.fetchone() is None:
                cursor.close()
                connection.close()
                raise HTTPException(status_code=404, detail=f"Record {record_id} not found")

            if body.filter is not None:
                cursor.execute(
                    "UPDATE your_catalog.your_schema.copy_forward_config"
                    " SET filter = %s, updated_by = %s, update_ts = %s WHERE id = %s",
                    (json.dumps(body.filter), "system", now, record_id),
                )
            if body.is_active is not None:
                cursor.execute(
                    "UPDATE your_catalog.your_schema.copy_forward_config"
                    " SET is_active = %s, updated_by = %s, update_ts = %s WHERE id = %s",
                    (int(body.is_active), "system", now, record_id),
                )
            cursor.execute(
                "SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active"
                " FROM your_catalog.your_schema.copy_forward_config WHERE id = %s",
                (record_id,),
            )
            row = cursor.fetchone()
            result = {
                "id": row.id, "filter": row.filter, "created_by": row.created_by,
                "create_ts": str(row.create_ts), "updated_by": row.updated_by,
                "update_ts": str(row.update_ts), "is_active": bool(row.is_active),
            }
            cursor.close()
            connection.close()
            return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 4: Run tests to confirm they pass (green)**

```bash
source venv/bin/activate && pytest backend/test_main.py -k "put_copy_forward" -v
```

Expected: 7 PASSED.

- [ ] **Step 5: Run full suite**

```bash
source venv/bin/activate && pytest backend/test_main.py -v
```

Expected: 21 PASSED.

- [ ] **Step 6: Commit**

```bash
git add backend/main.py backend/test_main.py
git commit -m "feat: add PUT /api/copy-forward-filters/{id} endpoint with partial update support"
```

---

## Task 4: Frontend — Simplify App.jsx

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Replace `frontend/src/App.jsx` entirely**

```jsx
import CopyForwardFilters from './CopyForwardFilters';

function App() {
  return (
    <div style={{ padding: '16px' }}>
      <CopyForwardFilters />
    </div>
  );
}

export default App;
```

- [ ] **Step 2: Verify the frontend still builds**

```bash
cd /home/urthilak/operational-manager-app/frontend && npm run build 2>&1 | tail -5
```

Expected: `✓ built in ...ms` with no errors.

- [ ] **Step 3: Commit**

```bash
cd /home/urthilak/operational-manager-app && git add frontend/src/App.jsx
git commit -m "feat: remove Databricks Dashboard section; App.jsx now renders CopyForwardFilters only"
```

---

## Task 5: Frontend — Update CopyForwardFilters.jsx

**Files:**
- Modify: `frontend/src/CopyForwardFilters.jsx`

- [ ] **Step 1: Replace `frontend/src/CopyForwardFilters.jsx` entirely**

```jsx
import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import FilterModal from './FilterModal';

function FilterTagsRenderer({ value, data }) {
  if (value == null || data == null) return null;
  try {
    const filter = JSON.parse(value);
    if (filter === null || typeof filter !== 'object' || Array.isArray(filter)) {
      return <span>{value}</span>;
    }
    const tagStyle = data.is_active
      ? { background: '#1a3a5c', color: '#7eb8f7' }
      : { background: '#3a1e1e', color: '#f08080' };
    return (
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px 0' }}>
        {Object.entries(filter).map(([key, val]) => (
          <span key={key} style={{ ...tagStyle, padding: '2px 6px', borderRadius: '3px', fontSize: '11px' }}>
            {key}: {Array.isArray(val) ? val.join(', ') : (typeof val === 'object' && val !== null ? JSON.stringify(val) : val)}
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

function ActionsRenderer({ data, context }) {
  return (
    <button
      onClick={() => context.onEdit(data)}
      style={{
        background: '#1e3a5f', color: '#7eb8f7', border: 'none',
        padding: '2px 8px', borderRadius: '3px', fontSize: '11px', cursor: 'pointer',
      }}
    >
      Edit
    </button>
  );
}

function CopyForwardFilters() {
  const [rowData, setRowData] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentFilter, setCurrentFilter] = useState(null);

  const fetchFilters = useCallback(() => {
    axios.get('/api/copy-forward-filters')
      .then(response => setRowData(response.data))
      .catch(error => console.error('Error fetching copy-forward filters:', error));
  }, []);

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  const handleEdit = useCallback((data) => {
    setCurrentFilter(data);
    setIsModalOpen(true);
  }, []);

  const handleCreate = () => {
    setCurrentFilter(null);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    setIsModalOpen(false);
    fetchFilters();
  };

  const handleClose = () => {
    setIsModalOpen(false);
  };

  const columnDefs = useMemo(() => [
    { field: 'id', headerName: 'ID', width: 280 },
    { field: 'filter', headerName: 'Filter', flex: 1, cellRenderer: FilterTagsRenderer },
    { field: 'is_active', headerName: 'Active', width: 90, cellRenderer: ActiveRenderer },
    { field: 'created_by', headerName: 'Created By', width: 120 },
    { field: 'create_ts', headerName: 'Created', width: 170 },
    { field: 'updated_by', headerName: 'Updated By', width: 120 },
    { field: 'update_ts', headerName: 'Updated', width: 170 },
    { headerName: 'Actions', width: 90, cellRenderer: ActionsRenderer, sortable: false },
  ], []);

  const gridContext = useMemo(() => ({ onEdit: handleEdit }), [handleEdit]);

  const getRowStyle = (params) => {
    if (!params.data?.is_active) return { opacity: 0.65 };
    return null;
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h2 style={{ margin: 0 }}>Copy Forward Filters</h2>
        <button
          onClick={handleCreate}
          style={{
            background: '#2563eb', color: 'white', border: 'none',
            padding: '6px 14px', borderRadius: '4px', fontSize: '13px', cursor: 'pointer',
          }}
        >
          + Create New Filter
        </button>
      </div>
      <div className="ag-theme-alpine" style={{ height: 300, width: '100%' }}>
        <AgGridReact
          rowData={rowData}
          columnDefs={columnDefs}
          rowHeight={52}
          getRowStyle={getRowStyle}
          context={gridContext}
        />
      </div>
      {isModalOpen && (
        <FilterModal
          record={currentFilter}
          onSave={handleSave}
          onClose={handleClose}
        />
      )}
    </div>
  );
}

export default CopyForwardFilters;
```

- [ ] **Step 2: Verify build still passes**

```bash
cd /home/urthilak/operational-manager-app/frontend && npm run build 2>&1 | tail -5
```

Expected: `✓ built in ...ms` — no errors. (FilterModal.jsx doesn't exist yet so this will error — see note below.)

**Note:** The build will fail at this step because `FilterModal` is imported but doesn't exist yet. That's expected — Task 6 creates it. Proceed to Task 6 immediately.

---

## Task 6: Frontend — Create FilterModal.jsx

**Files:**
- Create: `frontend/src/FilterModal.jsx`

- [ ] **Step 1: Create `frontend/src/FilterModal.jsx`**

```jsx
import { useState, useEffect } from 'react';
import axios from 'axios';

function ChipInput({ label, values, onChange }) {
  const [inputValue, setInputValue] = useState('');

  const handleKeyDown = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      const newValue = inputValue.trim().replace(/,$/, '');
      if (newValue && !values.includes(newValue)) {
        onChange([...values, newValue]);
      }
      setInputValue('');
    }
    if (e.key === 'Backspace' && !inputValue && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  return (
    <div style={{ marginBottom: '10px' }}>
      <label style={{ color: '#888', fontSize: '10px', display: 'block', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        {label}{values.length === 0 && <span style={{ color: '#444', fontWeight: 'normal' }}> (empty = not filtered)</span>}
      </label>
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center',
        background: '#0d0d1a',
        border: `1px solid ${values.length > 0 ? '#3a3a5e' : '#2d2d4e'}`,
        borderRadius: '3px', padding: '4px 6px', minHeight: '32px',
      }}>
        {values.map(val => (
          <span key={val} style={{ background: '#1a3a5c', color: '#7eb8f7', padding: '2px 6px', borderRadius: '3px', fontSize: '11px' }}>
            {val}
            <span
              onClick={() => onChange(values.filter(v => v !== val))}
              style={{ marginLeft: '4px', opacity: 0.6, cursor: 'pointer' }}
            >✕</span>
          </span>
        ))}
        <input
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={values.length === 0 ? 'type + Enter to add...' : 'add...'}
          style={{ background: 'transparent', border: 'none', color: '#ccc', fontSize: '11px', outline: 'none', minWidth: '80px', flex: 1 }}
        />
      </div>
    </div>
  );
}

function FilterModal({ record, onSave, onClose }) {
  const [fields, setFields] = useState([]);
  const [chipValues, setChipValues] = useState({});
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axios.get('/api/filter-fields')
      .then(response => {
        const fieldNames = response.data.fields;
        setFields(fieldNames);

        const initial = {};
        fieldNames.forEach(f => { initial[f] = []; });

        if (record) {
          try {
            const parsed = JSON.parse(record.filter);
            fieldNames.forEach(f => {
              const val = parsed[f];
              if (Array.isArray(val)) initial[f] = val;
              else if (val !== undefined) initial[f] = [String(val)];
            });
            setIsActive(record.is_active);
          } catch {
            // leave initial empty
          }
        }

        setChipValues(initial);
      })
      .catch(() => setError('Failed to load filter fields'));
  }, [record]);

  const buildFilterDict = () => {
    const dict = {};
    Object.entries(chipValues).forEach(([key, values]) => {
      if (values.length > 0) dict[key] = values;
    });
    return dict;
  };

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = { filter: buildFilterDict(), is_active: isActive };
      if (record) {
        await axios.put(`/api/copy-forward-filters/${record.id}`, payload);
      } else {
        await axios.post('/api/copy-forward-filters', payload);
      }
      onSave();
    } catch (err) {
      setError(err.response?.data?.detail || 'Save failed. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000,
    }}>
      <div style={{
        background: '#12122a', border: '1px solid #3a3a5e', borderRadius: '6px',
        padding: '20px', width: '420px', maxHeight: '80vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, color: '#ccc', fontSize: '14px' }}>
            {record ? 'Edit Filter' : 'Create Filter'}
          </h3>
          <span onClick={onClose} style={{ color: '#666', fontSize: '18px', cursor: 'pointer', lineHeight: 1 }}>✕</span>
        </div>

        <div style={{ marginBottom: '14px' }}>
          <label style={{ color: '#aaa', fontSize: '10px', display: 'block', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Status</label>
          <select
            value={isActive ? 'active' : 'inactive'}
            onChange={e => setIsActive(e.target.value === 'active')}
            style={{ width: '100%', background: '#0d0d1a', border: '1px solid #3a3a5e', color: '#ccc', padding: '6px 8px', borderRadius: '3px', fontSize: '12px', boxSizing: 'border-box' }}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div style={{ borderTop: '1px solid #2d2d4e', paddingTop: '10px', marginBottom: '10px', color: '#555', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Filter Criteria — type a value and press Enter
        </div>

        {fields.map(field => (
          <ChipInput
            key={field}
            label={field}
            values={chipValues[field] || []}
            onChange={vals => setChipValues(prev => ({ ...prev, [field]: vals }))}
          />
        ))}

        <div style={{ background: '#0d0d1a', border: '1px solid #2d2d4e', borderRadius: '3px', padding: '8px', marginBottom: '14px' }}>
          <div style={{ color: '#555', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>JSON Preview</div>
          <div style={{ color: '#7eb8f7', fontSize: '11px', fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {JSON.stringify(buildFilterDict())}
          </div>
        </div>

        {error && (
          <div style={{ color: '#f44336', fontSize: '11px', marginBottom: '10px' }}>{error}</div>
        )}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
            style={{ background: 'transparent', color: '#aaa', border: '1px solid #3a3a5e', padding: '5px 14px', borderRadius: '3px', fontSize: '12px', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            style={{ background: saving ? '#1a2a4a' : '#2563eb', color: 'white', border: 'none', padding: '5px 14px', borderRadius: '3px', fontSize: '12px', cursor: saving ? 'not-allowed' : 'pointer' }}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default FilterModal;
```

- [ ] **Step 2: Verify frontend builds cleanly**

```bash
cd /home/urthilak/operational-manager-app/frontend && npm run build 2>&1 | tail -5
```

Expected: `✓ built in ...ms` — no errors.

- [ ] **Step 3: Commit all frontend changes**

```bash
cd /home/urthilak/operational-manager-app && git add frontend/src/App.jsx frontend/src/CopyForwardFilters.jsx frontend/src/FilterModal.jsx
git commit -m "feat: add FilterModal with chip builder; update CopyForwardFilters with Create/Edit actions"
```

---

## Task 7: End-to-End Verification

**Files:** None changed — verification only.

- [ ] **Step 1: Run the full backend test suite**

```bash
cd /home/urthilak/operational-manager-app && source venv/bin/activate && pytest backend/test_main.py -v
```

Expected: 21 PASSED, 0 failed.

- [ ] **Step 2: Start the backend**

```bash
source venv/bin/activate && uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Expected: prints `Starting in LOCAL mode: Initializing in-memory SQLite database...`

- [ ] **Step 3: Open http://localhost:8000 in Chrome and verify**

Check:
- Page renders (no blank screen)
- "Copy Forward Filters" heading visible with "+ Create New Filter" button
- Grid shows 3 seeded rows with filter tag pills, Active column, Edit buttons
- Inactive row (APAC) is dimmed

- [ ] **Step 4: Test Create flow**

- Click "+ Create New Filter"
- Modal opens titled "Create Filter" with all 4 chip fields empty
- Type `EMEA` in Desk field, press Enter → chip appears; JSON preview updates
- Type `USD` in Currency, press Enter → JSON preview shows both
- Status = Active
- Click Save → modal closes, grid refreshes showing new row (4 total)

- [ ] **Step 5: Test Edit flow**

- Click Edit on any row
- Modal opens titled "Edit Filter" pre-populated with that row's chips and status
- Remove a chip, add a new value, change status
- Click Save → modal closes, grid refreshes showing updated row

- [ ] **Step 6: Test partial update**

- Click Edit on a row
- Change only the Status dropdown (leave chips unchanged)
- Click Save → grid refreshes, only status changed, filter chips unchanged

- [ ] **Step 7: Stop the server and note the fix for local dev**

```
Ctrl+C
```

**Note for user:** When running locally, always run `npm run build` from `frontend/` before starting uvicorn if you want to serve the latest UI from `http://localhost:8000`. Alternatively, run both servers:
- Terminal 1: `uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000`
- Terminal 2: `cd frontend && npm run dev` → open http://localhost:5173
