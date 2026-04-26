import json
import pytest
from fastapi.testclient import TestClient
from backend.main import app

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c

def test_get_user_me(client):
    response = client.get("/api/user/me")
    assert response.status_code == 200
    assert response.json()["id"] == "U12345678"

def test_schema_dimensions_crud(client):
    # 1. GET Options
    resp_options = client.get("/api/dimension-options")
    assert resp_options.status_code == 200
    schemas = resp_options.json()["schemas"]
    
    # 2. POST New
    payload = {
        "schema_name": schemas[0],
        "dimensions": ["Desk", "Book"],
        "is_active": True,
        "created_by": "U999"
    }
    resp_post = client.post("/api/schema-dimensions", json=payload)
    assert resp_post.status_code == 201
    record_id = resp_post.json()["id"]

    # 3. PUT Update
    update_payload = {
        "dimensions": ["Desk", "Currency"],
        "is_active": False,
        "updated_by": "U_EDIT"
    }
    resp_put = client.put(f"/api/schema-dimensions/{record_id}", json=update_payload)
    assert resp_put.status_code == 200

def test_materiality_configs_update(client):
    # 1. Get an existing record
    resp_get = client.get("/api/materiality-configs?page=1&size=1")
    record = resp_get.json()["data"][0]
    
    # 2. Update it
    payload = {
        "materiality_threshold_usd": 555555,
        "is_active": False,
        "updated_by": "U_AUDIT"
    }
    resp_put = client.put(f"/api/materiality-configs/{record['id']}", json=payload)
    assert resp_put.status_code == 200

def test_get_anomalies(client):
    response = client.get("/api/anomalies")
    assert response.status_code == 200
    assert "dates" in response.json()

def test_get_financial_anomalies(client):
    response = client.get("/api/financial-anomalies?page=1&size=5")
    assert response.status_code == 200
    assert "data" in response.json()

def test_copy_forward_filters_crud(client):
    # POST
    payload = {"filter": {"desk": ["TEST"]}, "is_active": True, "created_by": "U1"}
    resp_post = client.post("/api/copy-forward-filters", json=payload)
    assert resp_post.status_code == 201
    
    # GET
    resp_get = client.get("/api/copy-forward-filters")
    assert any(r["id"] == resp_post.json()["id"] for r in resp_get.json())
