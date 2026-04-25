import os
import sqlite3
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from databricks import sql

# 1. Determine Environment (Defaults to 'local' if not set)
APP_ENV = os.getenv("APP_ENV", "local").lower()

# Global variable to hold the in-memory SQLite connection
local_db_conn = None

# 2. Lifespan Manager: Runs on server startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    global local_db_conn
    
    if APP_ENV == "local":
        print("Starting in LOCAL mode: Initializing in-memory SQLite database...")
        # check_same_thread=False allows FastAPI's async workers to share this connection
        local_db_conn = sqlite3.connect(":memory:", check_same_thread=False)
        cursor = local_db_conn.cursor()
        
        # Create a mock table and insert dummy data for UI testing
        cursor.execute("CREATE TABLE mock_data (id INT, name TEXT, status TEXT)")
        cursor.executemany(
            "INSERT INTO mock_data VALUES (?, ?, ?)", 
            [
                (1, "Local Alice", "Active"),
                (2, "Local Bob", "Pending"),
                (3, "Local Charlie", "Inactive")
            ]
        )
        local_db_conn.commit()
    else:
        print(f"Starting in {APP_ENV.upper()} mode: Will connect to Databricks.")

    yield # This yields control back to FastAPI while the server runs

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

# 4. Mount React static files (Fails gracefully if the dist folder hasn't been built yet)
if os.path.exists("frontend/dist"):
    app.mount("/", StaticFiles(directory="frontend/dist", html=True), name="static")
else:
    print("Warning: frontend/dist not found. Static UI will not be served.")
