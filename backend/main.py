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

# 1. Determine Environment (Defaults to 'local' if not set)
APP_ENV = os.getenv("APP_ENV", "local").lower()

# Global variable to hold the in-memory SQLite connection
local_db_conn = None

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

# 2. Lifespan Manager: Runs on server startup/shutdown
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

# Pass the lifespan manager into FastAPI
app = FastAPI(lifespan=lifespan)

# 3. API Route with Environment Toggle
@app.get("/api/data")
def get_data():
    try:
        if APP_ENV == "local":
            # Fetch from in-memory SQLite
            cursor = local_db_conn.cursor()
            cursor.execute("SELECT id, name, status FROM mock_data")
            rows = cursor.fetchall()

            # SQLite fetchall() returns tuples (e.g., (1, "Alice", "Active"))
            result = [{"id": row[0], "name": row[1], "status": row[2]} for row in rows]
            return result

        else:
            # Fetch from Databricks
            connection = sql.connect(
                server_hostname=os.getenv("DATABRICKS_SERVER_HOSTNAME"),
                http_path=os.getenv("DATABRICKS_HTTP_PATH"),
                access_token=os.getenv("DATABRICKS_TOKEN")
            )

            cursor = connection.cursor()
            cursor.execute("SELECT id, name, status FROM your_catalog.your_schema.your_table LIMIT 500")
            rows = cursor.fetchall()

            # Databricks fetchall() returns Row objects with dot-notation attributes
            result = [{"id": row.id, "name": row.name, "status": row.status} for row in rows]

            cursor.close()
            connection.close()
            return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/filter-fields")
def get_filter_fields():
    return FILTER_FIELDS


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


# 4. Mount React static files (Fails gracefully if the dist folder hasn't been built yet)
if os.path.exists("frontend/dist"):
    app.mount("/", StaticFiles(directory="frontend/dist", html=True), name="static")
else:
    print("Warning: frontend/dist not found. Static UI will not be served.")
