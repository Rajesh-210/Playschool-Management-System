"""Automated API tests for the Playschool Management System."""

import os
from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_DB_PATH = BACKEND_DIR / "test_playschool.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["SEED_ON_STARTUP"] = "true"

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import DEFAULT_DEMO_PASSWORD  # noqa: E402


@pytest.fixture(scope="module")
def client():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    with TestClient(app) as test_client:
        yield test_client
    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def _login(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": DEFAULT_DEMO_PASSWORD},
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy", "database": "connected"}


def test_admin_seeded_dashboard_and_students(client: TestClient):
    headers = _login(client, "admin@littlebloom.edu")
    stats = client.get("/api/v1/dashboard/stats", headers=headers)
    assert stats.status_code == 200
    body = stats.json()
    assert body["total_students"] == 6
    assert body["total_classrooms"] == 4
    assert body["collected_fees_inr"] == 21000.0
    assert body["pending_fees_inr"] == 20500.0

    students = client.get("/api/v1/children", headers=headers)
    assert students.status_code == 200
    assert len(students.json()) == 6


def test_parent_scope_isolation(client: TestClient):
    headers = _login(client, "rajesh.parent@example.com")
    students = client.get("/api/v1/children", headers=headers)
    assert students.status_code == 200
    names = {f"{s['first_name']} {s['last_name']}" for s in students.json()}
    assert names == {"Aarav Kumar", "Diya Kumar"}

    # Parent cannot mark attendance or create fee invoices
    forbidden_att = client.post(
        "/api/v1/attendance",
        headers=headers,
        json={
            "child_id": 1,
            "attendance_date": "2026-12-14",
            "status": "PRESENT",
        },
    )
    assert forbidden_att.status_code == 403

    forbidden_fee = client.post(
        "/api/v1/fees",
        headers=headers,
        json={
            "child_id": 1,
            "billing_month": "Jan 2027",
            "tuition_amount": 5500,
            "meal_transport_amount": 1500,
            "due_date": "2027-01-10",
        },
    )
    assert forbidden_fee.status_code == 403


def test_teacher_attendance_and_daily_log(client: TestClient):
    headers = _login(client, "ananya.teacher@littlebloom.edu")
    att = client.post(
        "/api/v1/attendance",
        headers=headers,
        json={
            "child_id": 4,
            "attendance_date": "2026-12-15",
            "status": "PRESENT",
            "check_in_time": "09:00 AM",
            "dropped_by": "Vikram Reddy",
        },
    )
    assert att.status_code == 200
    assert att.json()["status"] == "PRESENT"

    log = client.post(
        "/api/v1/daily-logs",
        headers=headers,
        json={
            "child_id": 1,
            "log_date": "2026-12-15",
            "mood": "Happy",
            "meal_status": "All",
            "meal_notes": "Oats porridge and banana",
            "nap_duration": "45 mins",
            "potty_status": "Independent",
            "activities_summary": "Clay animals and rhyme time",
            "teacher_notes": "Great focus today.",
        },
    )
    assert log.status_code == 201
    assert log.json()["allergies"] == "Peanuts"


def test_admin_fee_payment_and_leave_approval(client: TestClient):
    parent_headers = _login(client, "rajesh.parent@example.com")
    leave_res = client.post(
        "/api/v1/leaves",
        headers=parent_headers,
        json={
            "child_id": 1,
            "start_date": "2026-12-22",
            "end_date": "2026-12-23",
            "reason": "Winter vacation travel",
        },
    )
    assert leave_res.status_code == 201
    leave_id = leave_res.json()["id"]

    admin_headers = _login(client, "admin@littlebloom.edu")
    approved = client.patch(
        f"/api/v1/leaves/{leave_id}/status",
        headers=admin_headers,
        json={"status": "APPROVED"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "APPROVED"

    created_inv = client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "child_id": 1,
            "billing_month": "Jan 2027",
            "tuition_amount": 5500,
            "meal_transport_amount": 1500,
            "due_date": "2027-01-10",
        },
    )
    assert created_inv.status_code == 201
    inv_id = created_inv.json()["id"]
    assert created_inv.json()["total_amount"] == 7000.0

    paid_inv = client.patch(
        f"/api/v1/fees/{inv_id}/payment",
        headers=admin_headers,
        json={"status": "PAID", "payment_method": "UPI"},
    )
    assert paid_inv.status_code == 200
    assert paid_inv.json()["status"] == "PAID"
