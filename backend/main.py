import json
import os
import sqlite3
import uuid
import logging
import random
from contextlib import asynccontextmanager
from datetime import datetime, timezone, timedelta
from typing import Optional, Any, Dict, List

from databricks import sql
from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# --- Logging Configuration ---
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("operational-manager-backend")

APP_ENV = os.getenv("APP_ENV", "local").lower()

# Whitelist of columns to prevent SQL injection
ALLOWED_COLUMNS = {
    "schema": "schema_name",
    "schema_name": "schema_name",
    "t_2_break_type": "t_2_break_type",
    "t_2_break_risk_factor": "t_2_break_risk_factor",
    "financial_hierarchy_l1": "financial_hierarchy_l1",
    "financial_hierarchy_l2": "financial_hierarchy_l2",
    "schema_dimension": "schema_dimension",
    "current_value_m": "current_value_m",
    "previous_value_m": "previous_value_m",
    "t_2_break_pct_diff": "t_2_break_pct_diff",
    "t_2_break_abs_diff_m": "t_2_break_abs_diff_m",
    "t_2_break_abs_z_score": "t_2_break_abs_z_score",
    "break_date": "break_date"
}

# --- Pydantic models ---

class FilterFieldsConfig(BaseModel):
    fields: list[str]

class CopyForwardFilterCreate(BaseModel):
    filter: dict
    is_active: bool
    created_by: Optional[str] = "system"

class CopyForwardFilterUpdate(BaseModel):
    filter: Optional[dict] = None
    is_active: Optional[bool] = None
    updated_by: Optional[str] = "system"

class MaterialityConfigUpdate(BaseModel):
    materiality_threshold_usd: Optional[int] = None
    is_active: Optional[bool] = None
    updated_by: Optional[str] = "system"

class SchemaDimensionCreate(BaseModel):
    schema_name: str
    dimensions: List[str]
    is_active: bool
    created_by: Optional[str] = "system"

class SchemaDimensionUpdate(BaseModel):
    dimensions: Optional[List[str]] = None
    is_active: Optional[bool] = None
    updated_by: Optional[str] = "system"

FILTER_FIELDS = FilterFieldsConfig(fields=["desk", "currency", "books", "region"])

PREDEFINED_SCHEMAS = [
    "SALES_REPORTING", "INVENTORY_MGMT", "CLIENT_REF_DATA", "TRADE_EXECUTION", "RISK_CALCULATION", 
    "COMPLIANCE_MONITORING", "CASH_RECONCILIATION", "SETTLEMENT_SYSTEM", "MARKET_DATA_FEED", "USER_AUTH_LOGS", 
    "LEDGER_ENTRIES", "MARGIN_CALL_LOGS", "DERIVATIVES_PRICING", "PORTFOLIO_BALANCES", "TAX_REPORTING_SERVICE",
    "FX_SPOT_TRADES", "EQUITY_DERIVATIVES", "FIXED_INCOME_PNL", "COMMODITIES_VAULT", "COLLATERAL_MGMT",
    "LEGAL_ENTITY_MASTER", "TRADE_LIFECYCLE_LOGS", "PRICING_CURVES", "VOLATILITY_SURFACES", "SWAP_CURVES",
    "CREDIT_DEFAULT_SWAPS", "ASSET_BACKED_SECURITIES", "TREASURY_LIQUIDITY", "REPO_MARKET_DATA", "SECURITIES_LENDING",
    "ESG_COMPLIANCE_SCORES", "AML_TRANSACTION_LOGS", "Kyc_DOCUMENT_META", "SUBSCRIPTION_BILLING", "PARTNER_PAYOUTS"
]

PREDEFINED_DIMENSIONS = [
    "Desk", "Book", "Region", "Currency", "Counterparty", "Strategy", "Product Type", 
    "Maturity Bucket", "Legal Entity", "Trader ID", "Exchange", "Asset Class", 
    "Portfolio ID", "Transaction Type", "Business Unit"
]

# --- Helper Functions ---

def safe_json_loads(val: Any) -> Any:
    if not val: return []
    if isinstance(val, (dict, list)): return val
    try:
        return json.loads(val) if isinstance(val, str) else []
    except: return []

def get_db_connection():
    if APP_ENV == "local": return local_db_conn
    return sql.connect(
        server_hostname=os.getenv("DATABRICKS_SERVER_HOSTNAME"),
        http_path=os.getenv("DATABRICKS_HTTP_PATH"),
        access_token=os.getenv("DATABRICKS_TOKEN")
    )

local_db_conn = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global local_db_conn
    if APP_ENV == "local":
        local_db_conn = sqlite3.connect(":memory:", check_same_thread=False)
        cursor = local_db_conn.cursor()
        
        # 1. Create Tables
        cursor.execute("CREATE TABLE copy_forward_config (id TEXT PRIMARY KEY, filter VARCHAR(255), created_by VARCHAR(255), create_ts TIMESTAMP, updated_by VARCHAR(255), update_ts TIMESTAMP, is_active INTEGER)")
        cursor.execute("CREATE TABLE anomaly_data (id TEXT PRIMARY KEY, schema_name VARCHAR(255), date DATE, anomaly_level INTEGER, description VARCHAR(255))")
        cursor.execute("CREATE TABLE financial_anomalies (id TEXT PRIMARY KEY, schema_name VARCHAR(255), t_2_break_type VARCHAR(255), t_2_break_risk_factor VARCHAR(255), financial_hierarchy_l1 VARCHAR(255), financial_hierarchy_l2 VARCHAR(255), schema_dimension VARCHAR(255), current_value_m DECIMAL(15,2), previous_value_m DECIMAL(15,2), t_2_break_pct_diff DECIMAL(15,2), t_2_break_abs_diff_m DECIMAL(15,2), t_2_break_abs_z_score DECIMAL(15,2), break_date DATE)")
        cursor.execute("CREATE INDEX idx_break_date ON financial_anomalies (break_date)")
        cursor.execute("CREATE TABLE anomaly_configs (id TEXT PRIMARY KEY, severity_level VARCHAR(255), z_score_lower_bound INTEGER, z_score_upper_bound INTEGER, condition VARCHAR(255), is_active INTEGER, rule_description VARCHAR(255), timestamp DATETIME)")
        cursor.execute("CREATE TABLE materiality_configs (id TEXT PRIMARY KEY, schema_name VARCHAR(255), risk_factor VARCHAR(255), materiality_threshold_usd INTEGER, is_active INTEGER, created_by VARCHAR(255), create_timestamp TIMESTAMP, updated_by VARCHAR(255), update_timestamp TIMESTAMP)")
        cursor.execute("CREATE TABLE schema_dimensions (id TEXT PRIMARY KEY, schema_name VARCHAR(255), dimensions TEXT, is_active INTEGER, created_by VARCHAR(255), create_timestamp TIMESTAMP, updated_by VARCHAR(255), update_timestamp TIMESTAMP)")

        # 2. Seed Data
        now = datetime.now(timezone.utc).isoformat()
        today = datetime.now(timezone.utc).date()

        # Seed Financial (1.2M)
        logger.info("Seeding 1.2M financial records (T-1, T-2, T-3)...")
        def financial_gen(date_str, count):
            for _ in range(count):
                c, p = round(random.uniform(10, 1000), 2), round(random.uniform(10, 1000), 2)
                yield (str(uuid.uuid4()), random.choice(PREDEFINED_SCHEMAS), "Type A", "High", "Eq", "US", "D1", c, p, round(((c-p)/p)*100, 2), abs(round(c-p, 2)), round(random.uniform(0, 4), 2), date_str)
        
        for i in range(1, 4):
            t_date = (today - timedelta(days=i)).isoformat()
            logger.info(f"Targeting date: {t_date}")
            for _ in range(8): # 8 x 50k = 400k per date
                cursor.executemany("INSERT INTO financial_anomalies VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", financial_gen(t_date, 50000))
        
        # Seed Anomaly Summary (7-day report)
        possible_descriptions = ["Variance exceeded threshold.", "Latency observed during sync.", "Inconsistent row hashes."]
        anomaly_seeds = []
        for i in range(10):
            d = (today - timedelta(days=i)).isoformat()
            for s in PREDEFINED_SCHEMAS[:15]:
                rv = random.random()
                level = 0 if rv < 0.7 else (1 if rv < 0.9 else 2)
                desc = random.choice(possible_descriptions) if (level > 0 or random.random() < 0.3) else ""
                anomaly_seeds.append((str(uuid.uuid4()), s, d, level, desc))
        cursor.executemany("INSERT INTO anomaly_data VALUES (?,?,?,?,?)", anomaly_seeds)

        # Seed Configuration Tables
        cursor.execute("INSERT INTO anomaly_configs VALUES (?,?,?,?,?,?,?,?)", (str(uuid.uuid4()), "Critical", 3, 10, "Z-Score > 3", 1, "Detect major statistical breaks", now))
        
        mat_seeds = []
        for _ in range(60):
            mat_seeds.append((str(uuid.uuid4()), random.choice(PREDEFINED_SCHEMAS), "Market Risk", 100000, 1, "system", now, "system", now))
        cursor.executemany("INSERT INTO materiality_configs VALUES (?,?,?,?,?,?,?,?,?)", mat_seeds)

        dim_seeds = []
        for i in range(12):
            dim_seeds.append((str(uuid.uuid4()), PREDEFINED_SCHEMAS[i], json.dumps(["Desk", "Book"]), 1, "system", now, "system", now))
        cursor.executemany("INSERT INTO schema_dimensions VALUES (?,?,?,?,?,?,?,?)", dim_seeds)

        cursor.executemany("INSERT INTO copy_forward_config VALUES (?,?,?,?,?,?,?)", [
            (str(uuid.uuid4()), '{"desk":["EMEA"]}', "alice", now, "alice", now, 1),
            (str(uuid.uuid4()), '{"desk":["APAC"]}', "carol", now, "carol", now, 0),
        ])

        local_db_conn.commit()
        logger.info("Local database initialization complete.")
    yield
    if local_db_conn: local_db_conn.close()

app = FastAPI(lifespan=lifespan)

@app.get("/api/user/me")
def get_current_user():
    return {"id": "U12345678", "first_name": "Operational", "last_name": "Manager"}

@app.get("/api/schema-dimensions")
def get_schema_dimensions(page: int = 1, size: int = 10):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM schema_dimensions")
        total = cursor.fetchone()[0]
        offset = (page - 1) * size
        cursor.execute("SELECT id, schema_name, dimensions, is_active, created_by, create_timestamp, updated_by, update_timestamp FROM schema_dimensions LIMIT ? OFFSET ?", (size, offset))
        rows = cursor.fetchall()
        data = [{"id": r[0], "schema_name": r[1], "dimensions": safe_json_loads(r[2]), "is_active": bool(r[3]), "created_by": r[4], "create_timestamp": r[5], "updated_by": r[6], "update_timestamp": r[7]} for r in rows]
        if APP_ENV != "local": cursor.close(); conn.close()
        return {"data": data, "meta": {"totalRowCount": total}}
    except Exception as e:
        logger.error(f"Schema Dimensions API Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to fetch schema dimensions.")

@app.get("/api/dimension-options")
def get_dimension_options():
    return {"schemas": PREDEFINED_SCHEMAS, "dimensions": PREDEFINED_DIMENSIONS}

@app.post("/api/schema-dimensions", status_code=201)
def create_schema_dimension(body: SchemaDimensionCreate):
    new_id, now = str(uuid.uuid4()), datetime.now(timezone.utc).isoformat()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("INSERT INTO schema_dimensions VALUES (?,?,?,?,?,?,?,?)", (new_id, body.schema_name, json.dumps(body.dimensions), int(body.is_active), body.created_by, now, body.created_by, now))
        if APP_ENV == "local": local_db_conn.commit()
        else: conn.commit(); cursor.close(); conn.close()
        return {"id": new_id, "success": True}
    except Exception as e:
        logger.error(f"Create Schema Dimension Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Creation failed.")

@app.put("/api/schema-dimensions/{config_id}")
def update_schema_dimension(config_id: str, body: SchemaDimensionUpdate):
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        if body.dimensions is not None:
            cursor.execute("UPDATE schema_dimensions SET dimensions=?, updated_by=?, update_timestamp=? WHERE id=?", (json.dumps(body.dimensions), body.updated_by, now, config_id))
        if body.is_active is not None:
            cursor.execute("UPDATE schema_dimensions SET is_active=?, updated_by=?, update_timestamp=? WHERE id=?", (int(body.is_active), body.updated_by, now, config_id))
        if APP_ENV == "local": local_db_conn.commit()
        else: conn.commit(); cursor.close(); conn.close()
        return {"success": True}
    except Exception as e:
        logger.error(f"Update Schema Dimension Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Update failed.")

@app.get("/api/materiality-configs")
def get_materiality_configs(page: int = 1, size: int = 10):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM materiality_configs")
        total = cursor.fetchone()[0]
        offset = (page - 1) * size
        cursor.execute("SELECT id, schema_name, risk_factor, materiality_threshold_usd, is_active, created_by, create_timestamp, updated_by, update_timestamp FROM materiality_configs LIMIT ? OFFSET ?", (size, offset))
        rows = cursor.fetchall()
        data = [{"id": r[0], "schema": r[1], "risk_factor": r[2], "materiality_threshold_usd": r[3], "is_active": bool(r[4]), "created_by": r[5], "create_timestamp": r[6], "updated_by": r[7], "update_timestamp": r[8]} for r in rows]
        if APP_ENV != "local": cursor.close(); conn.close()
        return {"data": data, "meta": {"totalRowCount": total}}
    except Exception as e:
        logger.error(f"Materiality API Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to fetch materiality configs.")

@app.put("/api/materiality-configs/{config_id}")
def update_materiality_config(config_id: str, body: MaterialityConfigUpdate):
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        if body.materiality_threshold_usd is not None:
            cursor.execute("UPDATE materiality_configs SET materiality_threshold_usd=?, updated_by=?, update_timestamp=? WHERE id=?", (body.materiality_threshold_usd, body.updated_by, now, config_id))
        if body.is_active is not None:
            cursor.execute("UPDATE materiality_configs SET is_active=?, updated_by=?, update_timestamp=? WHERE id=?", (int(body.is_active), body.updated_by, now, config_id))
        if APP_ENV == "local": local_db_conn.commit()
        else: conn.commit(); cursor.close(); conn.close()
        return {"success": True}
    except Exception as e:
        logger.error(f"Update Materiality Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Update failed.")

@app.get("/api/anomaly-configs")
def get_anomaly_configs():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, severity_level, z_score_lower_bound, z_score_upper_bound, condition, is_active, rule_description, timestamp FROM anomaly_configs")
        rows = cursor.fetchall()
        res = [{"id":r[0], "severity_level":r[1], "z_score_lower_bound":r[2], "z_score_upper_bound":r[3], "condition":r[4], "is_active":bool(r[5]), "rule_description":r[6], "timestamp":r[7]} for r in rows]
        if APP_ENV != "local": cursor.close(); conn.close()
        return res
    except Exception as e:
        logger.error(f"Anomaly Config Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to fetch anomaly configurations.")

@app.get("/api/financial-anomalies")
def get_financial_anomalies(page: int = 1, size: int = 20, breakDate: Optional[str] = None, globalFilter: Optional[str] = None, filters: str = '[]', sorting: str = '[]'):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        base_query = "FROM financial_anomalies WHERE 1=1"
        params = []
        if breakDate:
            base_query += " AND break_date = ?"
            params.append(breakDate)
        filter_list = json.loads(filters)
        for f in filter_list:
            col = ALLOWED_COLUMNS.get(f['id'])
            if col: base_query += f" AND {col} LIKE ?"; params.append(f"%{f['value']}%")
        if globalFilter:
            base_query += " AND (schema_name LIKE ? OR t_2_break_type LIKE ? OR t_2_break_risk_factor LIKE ?)"
            params.extend([f"%{globalFilter}%"] * 3)
        cursor.execute(f"SELECT COUNT(*) {base_query}", params)
        total = cursor.fetchone()[0]
        data_query = f"SELECT id, schema_name, t_2_break_type, t_2_break_risk_factor, financial_hierarchy_l1, financial_hierarchy_l2, schema_dimension, current_value_m, previous_value_m, t_2_break_pct_diff, t_2_break_abs_diff_m, t_2_break_abs_z_score, break_date {base_query}"
        sort_list = json.loads(sorting)
        if sort_list:
            sort_parts = [f"{ALLOWED_COLUMNS.get(s['id'])} {'DESC' if s['desc'] else 'ASC'}" for s in sort_list if ALLOWED_COLUMNS.get(s['id'])]
            if sort_parts: data_query += " ORDER BY " + ", ".join(sort_parts)
        else: data_query += " ORDER BY id ASC"
        data_query += " LIMIT ? OFFSET ?"
        params.extend([size, (page - 1) * size])
        cursor.execute(data_query, params)
        rows = cursor.fetchall()
        if APP_ENV != "local": cursor.close(); conn.close()
        return {
            "data": [{ "id": r[0], "schema": r[1], "t_2_break_type": r[2], "t_2_break_risk_factor": r[3], "financial_hierarchy_l1": r[4], "financial_hierarchy_l2": r[5], "schema_dimension": r[6], "current_value_m": r[7], "previous_value_m": r[8], "t_2_break_pct_diff": r[9], "t_2_break_abs_diff_m": r[10], "t_2_break_abs_z_score": r[11], "break_date": r[12]} for r in rows],
            "meta": {"totalRowCount": total}
        }
    except Exception as e:
        logger.error(f"Financial API Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Data retrieval failed.")

@app.get("/api/anomalies")
def get_anomalies():
    try:
        today = datetime.now(timezone.utc).date()
        date_list = [(today - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
        conn = get_db_connection()
        cursor = conn.cursor()
        placeholders = ','.join(['?'] * len(date_list))
        cursor.execute(f"SELECT schema_name, date, anomaly_level, description FROM anomaly_data WHERE date IN ({placeholders}) ORDER BY schema_name, date ASC", date_list)
        rows = cursor.fetchall()
        schemas_data = {}
        for r in rows:
            if r[0] not in schemas_data: schemas_data[r[0]] = []
            schemas_data[r[0]].append({"date": r[1], "level": r[2], "description": r[3]})
        result = []
        for s_name, records in schemas_data.items():
            row = {"schema": s_name, "statuses": {}, "description": ""}
            desc_lines, counter, record_map = [], 0, {rec["date"]: rec for rec in records}
            for idx, d in enumerate(date_list):
                rec = record_map.get(d)
                if rec:
                    st = "Major Anomalies" if rec["level"] == 2 else ("Minor Anomalies" if rec["level"] == 1 else "No Anomalies")
                    if rec["description"]:
                        counter += 1
                        row["statuses"][f"d{idx+1}"] = f"{st}[{counter}]"
                        desc_lines.append(f"[{counter}] {rec['description']}")
                    else: row["statuses"][f"d{idx+1}"] = st
                else: row["statuses"][f"d{idx+1}"] = "N/A"
            row["description"] = "\n".join(desc_lines)
            result.append(row)
        if APP_ENV != "local": cursor.close(); conn.close()
        return {"dates": date_list, "data": result}
    except Exception as e:
        logger.error(f"Anomaly API Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Report generation failed.")

@app.get("/api/copy-forward-filters")
def get_copy_forward_filters():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, filter, created_by, create_ts, updated_by, update_ts, is_active FROM copy_forward_config")
        rows = cursor.fetchall()
        res = [{"id":r[0], "filter":safe_json_loads(r[1]), "created_by":r[2], "create_ts":r[3], "updated_by":r[4], "update_ts":r[5], "is_active":bool(r[6])} for r in rows]
        if APP_ENV != "local": cursor.close(); conn.close()
        return res
    except Exception as e:
        logger.error(f"Config API Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Config retrieval failed.")

@app.get("/api/filter-fields")
def get_filter_fields(): return FILTER_FIELDS

@app.post("/api/copy-forward-filters", status_code=201)
def create_filter(body: CopyForwardFilterCreate):
    new_id, now = str(uuid.uuid4()), datetime.now(timezone.utc).isoformat()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("INSERT INTO copy_forward_config VALUES (?,?,?,?,?,?,?)", (new_id, json.dumps(body.filter), body.created_by, now, body.created_by, now, int(body.is_active)))
        if APP_ENV == "local": local_db_conn.commit()
        else: conn.commit(); cursor.close(); conn.close()
        return {"id": new_id, "filter": body.filter, "is_active": body.is_active}
    except Exception as e:
        logger.error(f"Create Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Creation failed.")

@app.put("/api/copy-forward-filters/{record_id}")
def update_filter(record_id: str, body: CopyForwardFilterUpdate):
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        if body.filter is not None:
            cursor.execute("UPDATE copy_forward_config SET filter=?, updated_by=?, update_ts=? WHERE id=?", (json.dumps(body.filter), body.updated_by, now, record_id))
        if body.is_active is not None:
            cursor.execute("UPDATE copy_forward_config SET is_active=?, updated_by=?, update_ts=? WHERE id=?", (int(body.is_active), body.updated_by, now, record_id))
        if APP_ENV == "local": local_db_conn.commit()
        else: conn.commit(); cursor.close(); conn.close()
        return {"id": record_id, "success": True}
    except Exception as e:
        logger.error(f"Update Error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Update failed.")

if os.path.exists("frontend/dist"):
    app.mount("/", StaticFiles(directory="frontend/dist", html=True), name="static")
else:
    logger.warning("frontend/dist not found. Static UI will not be served.")
