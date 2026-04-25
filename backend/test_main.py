import json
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
