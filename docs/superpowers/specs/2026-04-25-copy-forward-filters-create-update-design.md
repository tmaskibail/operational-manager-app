# Copy Forward Filters — Create & Update Design Spec

**Date:** 2026-04-25
**Scope:** Add Create and Update (partial) functionality to the Copy Forward Filters section. Remove the Databricks Dashboard UI section. The copy-forward execution logic remains out of scope.

---

## Overview

Users can create new copy-forward filter records and edit existing ones via a modal form. The modal presents a per-field chip input builder for the JSON filter criteria (fields defined by a backend Pydantic model) and an Active/Inactive status dropdown. Partial updates are supported — either `filter` or `is_active` (or both) may be updated independently.

---

## Changes to Existing Code

### Frontend: Remove Databricks Dashboard section

`App.jsx` is simplified to render only `<CopyForwardFilters />`. The `h2`, AG Grid, and axios fetch for `/api/data` are removed from the component tree. The backend `/api/data` endpoint is left in place (not deleted).

---

## Data Layer

`copy_forward_config` schema is unchanged. No migration needed.

| Column | Notes |
|---|---|
| `id` | UUID, generated on backend at create time |
| `filter` | JSON string stored as VARCHAR(255) |
| `created_by` | Hardcoded to `"system"` |
| `create_ts` | Set to `datetime.utcnow()` at create time, never updated |
| `updated_by` | Hardcoded to `"system"` |
| `update_ts` | Set to `datetime.utcnow()` at create and every update |
| `is_active` | INTEGER 0/1 in SQLite, coerced to bool in API response |

---

## Backend

### New Pydantic models

```python
class FilterFieldsConfig(BaseModel):
    fields: list[str]  # e.g. ["desk", "currency", "books", "region"]

class CopyForwardFilterCreate(BaseModel):
    filter: dict       # e.g. {"desk": ["EMEA"], "currency": ["USD", "EUR"]}
    is_active: bool

class CopyForwardFilterUpdate(BaseModel):
    filter: Optional[dict] = None
    is_active: Optional[bool] = None
```

`FilterFieldsConfig` is instantiated as a module-level constant in `main.py` — this is the single source of truth for available filter fields. Changing the field list here automatically changes what the frontend modal shows.

### New endpoints

**`GET /api/filter-fields`**
- Returns the `FilterFieldsConfig` fields list.
- No DB query — reads from the module-level constant.
- Response: `{ "fields": ["desk", "currency", "books", "region"] }`

**`POST /api/copy-forward-filters`**
- Accepts `CopyForwardFilterCreate` body.
- Generates UUID for `id`.
- Serializes `filter` dict to JSON string via `json.dumps()`.
- Sets `created_by = "system"`, `create_ts = datetime.utcnow()`, `updated_by = "system"`, `update_ts = datetime.utcnow()`.
- Returns the full created record (id, filter as string, all timestamps, is_active as bool).
- SQLite: `INSERT INTO copy_forward_config VALUES (?, ?, ?, ?, ?, ?, ?)` then `local_db_conn.commit()`.
- Databricks: same INSERT against `your_catalog.your_schema.copy_forward_config`.

**`PUT /api/copy-forward-filters/{id}`**
- Accepts `CopyForwardFilterUpdate` body (both fields optional).
- Returns `400` if both `filter` and `is_active` are `None` (nothing to update).
- Returns `404` if the id doesn't exist.
- Only updates fields that are not `None`. Always updates `updated_by` and `update_ts` when any field changes.
- After committing, does a `SELECT` on the updated row and returns the full record.
- SQLite: separate `UPDATE` statements per provided field, then `local_db_conn.commit()`, then `SELECT` to return updated row.
- Databricks: same pattern against the prod table.

### Import additions

`from datetime import datetime, timezone`, `import json`, `from typing import Optional` added to `backend/main.py`. Use `datetime.now(timezone.utc)` (not the deprecated `datetime.utcnow()`).

---

## Frontend

### File changes

| Action | File | Responsibility |
|---|---|---|
| Modify | `frontend/src/App.jsx` | Remove Databricks Dashboard; render only `<CopyForwardFilters />` |
| Modify | `frontend/src/CopyForwardFilters.jsx` | Add button, Actions column, modal state |
| Create | `frontend/src/FilterModal.jsx` | Modal with chip builder + status dropdown |

### `App.jsx` (simplified)

```jsx
import CopyForwardFilters from './CopyForwardFilters';

function App() {
  return (
    <div style={{ padding: '16px' }}>
      <CopyForwardFilters />
    </div>
  );
}
```

No AG Grid CSS imports needed here — `CopyForwardFilters.jsx` imports them.

### `CopyForwardFilters.jsx` additions

- **State:** `isModalOpen` (bool), `currentFilter` (null = create mode, object = edit mode).
- **`fetchFilters()`** extracted as a named function (called on mount and after every successful save).
- **`+ Create New Filter` button** above the grid — sets `currentFilter = null`, opens modal.
- **Actions column** added to `columnDefs`: renders an `Edit` button; `cellRenderer` calls `setCurrentFilter(data)` and `setIsModalOpen(true)`.
- **`<FilterModal />`** rendered when `isModalOpen`, receives:
  - `record` — null (create) or the full row object (edit)
  - `onSave` — closes modal, calls `fetchFilters()`
  - `onClose` — closes modal without refresh

### `FilterModal.jsx`

**Props:** `record` (null | object), `onSave`, `onClose`

**Behaviour on open:**
1. `GET /api/filter-fields` → populates the list of chip input fields.
2. If `record` is not null, parse `record.filter` JSON string → pre-populate chips with existing values. Set status dropdown from `record.is_active`.
3. If `record` is null, all chip inputs are empty, status defaults to `Active`.

**Chip input interaction (per field):**
- Displayed as a flex container with value chips + a text input at the end.
- Type a value, press `Enter` (or comma) → adds as a chip.
- Click `✕` on a chip → removes it.
- Fields with zero chips are excluded from the submitted `filter` dict.

**Live JSON preview:** reads current chip state, builds the dict (arrays for fields with ≥1 chip), and displays it as a formatted string.

**Submit:**
- Builds `filter` dict from chip state (omit empty fields).
- If `record` is null: `POST /api/copy-forward-filters` with `{ filter, is_active }`.
- If `record` is not null: `PUT /api/copy-forward-filters/{record.id}` with `{ filter, is_active }` (always sends both since the modal shows both).
- On success: calls `onSave()`.
- On error: displays inline error message below the Save button.

**Title:** `"Create Filter"` when `record` is null, `"Edit Filter"` when editing.

---

## Out of Scope

- Delete functionality
- Authentication / real `created_by` / `updated_by` values
- Validation beyond required field presence (e.g. no duplicate filter detection)
- The copy-forward execution logic itself
