# Copy Forward Filters — Design Spec

**Date:** 2026-04-25
**Scope:** Read-only view of copy-forward filter configuration. Create/update functionality is out of scope for this spec and will be addressed separately.

---

## Overview

Add a "Copy Forward Filters" section to the operational manager UI. Users view all copy-forward filter records (active and inactive) fetched from the backend, displayed in an AG Grid with filter criteria rendered as key-value tag pills.

---

## Data Layer

### Table: `copy_forward_config`

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT | UUID primary key |
| `filter` | VARCHAR(255) | JSON string, e.g. `{"desk":"EMEA","books":["A","B"]}` |
| `created_by` | VARCHAR(255) | |
| `create_ts` | TIMESTAMP | ISO 8601 string |
| `updated_by` | VARCHAR(255) | |
| `update_ts` | TIMESTAMP | ISO 8601 string |
| `is_active` | BOOLEAN | Stored as INTEGER (0/1) in SQLite |

### Local (SQLite)

Table created inside the `lifespan()` function in `backend/main.py` alongside the existing `mock_data` table. Seeded with 3 rows (2 active, 1 inactive) so the grid renders meaningful content in local dev.

### Production (Databricks)

Full table path: `your_catalog.your_schema.copy_forward_config` (placeholder — replace before prod deployment).

---

## Backend

### New endpoint

```
GET /api/copy-forward-filters
```

- Returns all rows from `copy_forward_config`, no server-side filtering.
- Local mode: queries the in-memory SQLite table.
- Prod mode: queries Databricks with `SELECT * FROM your_catalog.your_schema.copy_forward_config`.
- `is_active` is coerced from SQLite integer (0/1) to Python bool before serialisation.
- `filter` is returned as a raw JSON string — the frontend is responsible for parsing it.

**Response shape:**

```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "filter": "{\"desk\":\"EMEA\",\"books\":[\"A\",\"B\"]}",
    "created_by": "alice",
    "create_ts": "2025-01-10T09:00:00",
    "updated_by": "bob",
    "update_ts": "2025-03-05T14:22:00",
    "is_active": true
  }
]
```

### File changes

- `backend/main.py` — add SQLite table init + seed in `lifespan()`, add `/api/copy-forward-filters` route.

---

## Frontend

### New component: `frontend/src/CopyForwardFilters.jsx`

Standalone component responsible for the "Copy Forward Filters" section. Fetches from `/api/copy-forward-filters` on mount via axios. Renders an AG Grid with the following column definitions:

| AG Grid column | Source field | Rendering |
|---|---|---|
| ID | `id` | Plain text, narrow column |
| Filter | `filter` | Custom cell renderer — parses JSON string, renders each key-value pair as a pill tag |
| Active | `is_active` | `✓ Yes` (green) or `✗ No` (red) |
| Created By | `created_by` | Plain text |
| Created | `create_ts` | Plain text (ISO string as-is) |
| Updated By | `updated_by` | Plain text |
| Updated | `update_ts` | Plain text (ISO string as-is) |

**Filter tag rendering logic:**

- Parse `filter` JSON string.
- For each key, render a pill: `key: value` (arrays joined with `, `).
- Active rows: blue pills (`background: #1a3a5c; color: #7eb8f7`).
- Inactive rows: red pills (`background: #3a1e1e; color: #f08080`).
- Entire inactive row dimmed to 65% opacity via AG Grid row class rules.

### Updated file: `frontend/src/App.jsx`

- Import and render `<CopyForwardFilters />` below the existing grid.
- Section heading "Copy Forward Filters" lives inside the component, not in `App.jsx`.

---

## Out of Scope

- Creating new filters
- Updating or deactivating existing filters
- Pagination or server-side filtering
- Authentication / populated `created_by` / `updated_by` from a real user session
