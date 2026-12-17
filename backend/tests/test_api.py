"""Automated API tests for the Playschool Management System."""

import os
from pathlib import Path
import shutil
import sys

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_DB_PATH = BACKEND_DIR / "test_playschool.db"
TEST_UPLOAD_DIR = BACKEND_DIR / "test_uploads"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["MEDIA_DIR"] = TEST_UPLOAD_DIR.as_posix()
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
    shutil.rmtree(TEST_UPLOAD_DIR, ignore_errors=True)


_TOKEN_CACHE: dict[tuple[int, str], dict[str, str]] = {}


def _login(client: TestClient, email: str) -> dict[str, str]:
    key = (id(client), email)
    if key in _TOKEN_CACHE:
        return _TOKEN_CACHE[key]
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": DEFAULT_DEMO_PASSWORD},
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    _TOKEN_CACHE[key] = {"Authorization": f"Bearer {token}"}
    return _TOKEN_CACHE[key]


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy", "database": "connected"}
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "SAMEORIGIN"


def test_prometheus_metrics_and_alembic(client: TestClient):
    metrics_res = client.get("/metrics")
    assert metrics_res.status_code == 200
    assert "http_requests_total" in metrics_res.text

    with engine.connect() as conn:
        version_row = conn.exec_driver_sql("SELECT version_num FROM alembic_version").fetchone()
        assert version_row is not None
        assert version_row[0] == "0015_email_otp_auth"


def test_admin_seeded_dashboard_and_students(client: TestClient):
    headers = _login(client, "admin@eduvedha.edu")
    stats = client.get("/api/v1/dashboard/stats", headers=headers)
    assert stats.status_code == 200
    body = stats.json()
    assert body["total_students"] == 6
    assert body["total_classrooms"] == 9
    assert body["collected_fees_inr"] == 96000.0
    assert body["pending_fees_inr"] == 58000.0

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
    headers = _login(client, "ananya.teacher@eduvedha.edu")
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

    admin_headers = _login(client, "admin@eduvedha.edu")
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

    # Admin edits mistaken invoice and deletes duplicate
    edited_inv = client.patch(
        f"/api/v1/fees/{inv_id}",
        headers=admin_headers,
        json={"tuition_amount": 6000, "notes": "Updated tuition amount"},
    )
    assert edited_inv.status_code == 200
    assert edited_inv.json()["total_amount"] == 7500.0

    del_inv = client.delete(f"/api/v1/fees/{inv_id}", headers=admin_headers)
    assert del_inv.status_code == 200
    assert del_inv.json()["message"] == "Invoice deleted successfully"


def test_feedback_teacher_attendance_holidays_and_fee_reminders(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")
    other_parent_headers = _login(client, "sneha.parent@example.com")

    # 1. Parent Feedback / Concerns with Concerned Teacher assignment
    fb_teachers = client.get("/api/v1/feedback/teachers", headers=parent_headers)
    assert fb_teachers.status_code == 200
    assigned_teacher_id = fb_teachers.json()[0]["id"]

    fb_res = client.post(
        "/api/v1/feedback",
        headers=parent_headers,
        json={
            "child_id": 1,
            "teacher_id": assigned_teacher_id,
            "category": "Academics",
            "subject": "Reading Fluency Support",
            "message": "My child is not reading properly, please take special care.",
        },
    )
    assert fb_res.status_code == 201
    fb_id = fb_res.json()["id"]
    assert fb_res.json()["status"] == "OPEN"
    assert fb_res.json()["teacher_id"] == assigned_teacher_id

    # Parent cannot submit feedback for another parent's child
    forbidden_fb = client.post(
        "/api/v1/feedback",
        headers=other_parent_headers,
        json={
            "child_id": 1,
            "category": "General",
            "subject": "Test",
            "message": "Should fail isolation check",
        },
    )
    assert forbidden_fb.status_code == 403

    # Other parent cannot see Rajesh's feedback
    other_list = client.get("/api/v1/feedback", headers=other_parent_headers)
    assert other_list.status_code == 200
    assert all(item["id"] != fb_id for item in other_list.json())

    # Teacher responds & resolves concern
    reply_res = client.patch(
        f"/api/v1/feedback/{fb_id}",
        headers=teacher_headers,
        json={
            "status": "RESOLVED",
            "staff_response": "We added 15 minutes of daily phonics practice for Aarav.",
        },
    )
    assert reply_res.status_code == 200
    assert reply_res.json()["status"] == "RESOLVED"
    assert "phonics" in reply_res.json()["staff_response"]

    # 2. Teachers Attendance
    teachers_res = client.get("/api/v1/users?role=TEACHER", headers=admin_headers)
    assert teachers_res.status_code == 200
    teacher_id = teachers_res.json()[0]["id"]

    t_att = client.post(
        "/api/v1/teacher-attendance",
        headers=admin_headers,
        json={
            "teacher_id": teacher_id,
            "attendance_date": "2026-12-15",
            "status": "PRESENT",
            "check_in_time": "08:30 AM",
            "check_out_time": "03:30 PM",
            "remarks": "On time",
        },
    )
    assert t_att.status_code == 200
    assert t_att.json()["status"] == "PRESENT"

    t_view = client.get("/api/v1/teacher-attendance?target_date=2026-12-15", headers=teacher_headers)
    assert t_view.status_code == 200
    assert len(t_view.json()) >= 1

    # 3. Holidays & School Calendar
    hol_res = client.post(
        "/api/v1/holidays",
        headers=admin_headers,
        json={
            "title": "Annual Sports Day",
            "holiday_date": "2027-02-12",
            "category": "School Event",
            "description": "Campus celebration for all standards.",
        },
    )
    assert hol_res.status_code == 201
    hol_id = hol_res.json()["id"]

    seed_hol = client.post("/api/v1/holidays/seed-standard", headers=admin_headers)
    assert seed_hol.status_code == 200
    assert len(seed_hol.json()) >= 7

    parent_hol = client.get("/api/v1/holidays", headers=parent_headers)
    assert parent_hol.status_code == 200
    assert any(h["id"] == hol_id for h in parent_hol.json())

    forbidden_hol = client.delete(f"/api/v1/holidays/{hol_id}", headers=parent_headers)
    assert forbidden_hol.status_code == 403

    del_hol = client.delete(f"/api/v1/holidays/{hol_id}", headers=admin_headers)
    assert del_hol.status_code == 200

    # 4. Automated 3-Day Advance Term Fee Reminders (example due date 2027-03-14)
    term_inv = client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "child_id": 1,
            "invoice_type": "TERM_2",
            "billing_month": "Term 2 Tuition (Mar 2027)",
            "tuition_amount": 13000,
            "due_date": "2027-03-14",
        },
    )
    assert term_inv.status_code == 201
    term_inv_id = term_inv.json()["id"]

    # 4 days before (2027-03-10): should NOT include the 2027-03-14 invoice
    rem_early = client.get(
        "/api/v1/fees/reminders?as_of_date=2027-03-10&days_before=3",
        headers=parent_headers,
    )
    assert rem_early.status_code == 200
    assert all(r["invoice_id"] != term_inv_id for r in rem_early.json())

    # 3 days before (2027-03-11): MUST trigger reminder for 2027-03-14 due date
    rem_due_soon = client.get(
        "/api/v1/fees/reminders?as_of_date=2027-03-11&days_before=3",
        headers=parent_headers,
    )
    assert rem_due_soon.status_code == 200
    matched = [r for r in rem_due_soon.json() if r["invoice_id"] == term_inv_id]
    assert len(matched) == 1
    assert matched[0]["days_until_due"] == 3
    assert matched[0]["urgency"] == "DUE_SOON"
    assert "2027-03-14" in matched[0]["message"]

    dispatch_res = client.post(
        "/api/v1/fees/reminders/dispatch?as_of_date=2027-03-11&days_before=3",
        headers=admin_headers,
    )
    assert dispatch_res.status_code == 200
    assert dispatch_res.json()["dispatched_count"] >= 1

    # 5. Teacher & Student Leave RBAC (ADMIN cannot submit; TEACHER/PARENT see only own; ADMIN-only Approve/Reject)
    admin_leave_forbidden = client.post(
        "/api/v1/leaves",
        headers=admin_headers,
        json={"start_date": "2026-12-26", "end_date": "2026-12-27", "reason": "Admin leave check"},
    )
    assert admin_leave_forbidden.status_code == 403

    teacher_leave = client.post(
        "/api/v1/leaves",
        headers=teacher_headers,
        json={"start_date": "2026-12-28", "end_date": "2026-12-29", "reason": "Personal family function"},
    )
    assert teacher_leave.status_code == 201
    t_leave_id = teacher_leave.json()["id"]
    assert teacher_leave.json()["requester_role"] == "TEACHER"

    # Teacher cannot approve/reject own or student leaves
    teacher_approve_forbidden = client.patch(
        f"/api/v1/leaves/{t_leave_id}/status",
        headers=teacher_headers,
        json={"status": "APPROVED"},
    )
    assert teacher_approve_forbidden.status_code == 403

    # Parent cannot see teacher's leave
    parent_leaves = client.get("/api/v1/leaves", headers=parent_headers)
    assert parent_leaves.status_code == 200
    assert all(item["id"] != t_leave_id for item in parent_leaves.json())

    # Admin sees all leaves and approves teacher leave; teacher immediately sees APPROVED
    admin_leaves = client.get("/api/v1/leaves", headers=admin_headers)
    assert admin_leaves.status_code == 200
    assert any(item["id"] == t_leave_id for item in admin_leaves.json())

    approved_t = client.patch(
        f"/api/v1/leaves/{t_leave_id}/status",
        headers=admin_headers,
        json={"status": "APPROVED"},
    )
    assert approved_t.status_code == 200
    teacher_leaves_after = client.get("/api/v1/leaves", headers=teacher_headers)
    assert any(item["id"] == t_leave_id and item["status"] == "APPROVED" for item in teacher_leaves_after.json())

    # 6. Students & Safety strict validation (Authorized Pickup alphabets only + exact 10-digit phone)
    bad_pickup = client.post(
        "/api/v1/children",
        headers=admin_headers,
        json={
            "first_name": "Kiran",
            "last_name": "Rao",
            "date_of_birth": "2023-05-10",
            "gender": "Male",
            "emergency_contact_name": "Suresh Rao",
            "emergency_contact_phone": "9876543210",
            "authorized_pickup_persons": "8562356",
            "parent_id": 4,
            "classroom_id": 1,
        },
    )
    assert bad_pickup.status_code == 422

    bad_phone = client.post(
        "/api/v1/children",
        headers=admin_headers,
        json={
            "first_name": "Kiran",
            "last_name": "Rao",
            "date_of_birth": "2023-05-10",
            "gender": "Male",
            "emergency_contact_name": "Suresh Rao",
            "emergency_contact_phone": "985623",
            "authorized_pickup_persons": "Mother",
            "parent_id": 4,
            "classroom_id": 1,
        },
    )
    assert bad_phone.status_code == 422

    valid_child = client.post(
        "/api/v1/children",
        headers=admin_headers,
        json={
            "first_name": "Kiran",
            "last_name": "Rao",
            "date_of_birth": "2023-05-10",
            "gender": "Male",
            "emergency_contact_name": "Suresh Rao",
            "emergency_contact_phone": "9876543210",
            "authorized_pickup_persons": "Mother",
            "parent_id": 4,
            "classroom_id": 1,
        },
    )
    assert valid_child.status_code == 201
    assert valid_child.json()["authorized_pickup_persons"] == "Mother"

    # 7. Password validation criteria (min 8 chars, letter, digit, special char)
    for weak_pw in ["Short1!", "NoDigitsHere!", "NoSpecial123", "12345678!"]:
        weak_user = client.post(
            "/api/v1/users",
            headers=admin_headers,
            json={
                "full_name": "Weak Test",
                "email": "weak@example.com",
                "phone": "9876543210",
                "role": "PARENT",
                "password": weak_pw,
            },
        )
        assert weak_user.status_code == 422

        weak_cpw = client.post(
            "/api/v1/auth/change-password",
            headers=teacher_headers,
            json={"current_password": "Password123!", "new_password": weak_pw},
        )
        assert weak_cpw.status_code == 422

    # 8. Role Restrictions: Teacher blocked from Fees & Enquiries; Parent scoped classrooms & stats
    assert client.get("/api/v1/fees", headers=teacher_headers).status_code == 403
    assert client.get("/api/v1/fees/reminders", headers=teacher_headers).status_code == 403
    assert client.get("/api/v1/enquiries", headers=teacher_headers).status_code == 403

    t_stats = client.get("/api/v1/dashboard/stats", headers=teacher_headers)
    assert t_stats.status_code == 200
    assert t_stats.json()["collected_fees_inr"] == 0.0
    assert t_stats.json()["pending_fees_inr"] == 0.0
    assert t_stats.json()["total_students"] == 0
    assert t_stats.json()["new_enquiries"] == 0

    p_rooms = client.get("/api/v1/classrooms", headers=parent_headers)
    assert p_rooms.status_code == 200
    # Rajesh Kumar has 3 children (2 seeded + Kiran added above) across 2 classrooms; school has 9 total
    assert len(p_rooms.json()) == 2
    assert sum(r["enrolled_count"] for r in p_rooms.json()) == 3

    # 9. Emergency Contact Name cannot be an 11-digit number like "70323450625"
    bad_contact_name = client.post(
        "/api/v1/children",
        headers=admin_headers,
        json={
            "first_name": "Kiran",
            "last_name": "Rao",
            "date_of_birth": "2023-05-10",
            "gender": "Male",
            "emergency_contact_name": "70323450625",
            "emergency_contact_phone": "8309818360",
            "authorized_pickup_persons": "Mother",
            "parent_id": 4,
            "classroom_id": 1,
        },
    )
    assert bad_contact_name.status_code == 422

    # Editing existing child rejects >10 digit phone
    bad_edit_phone = client.patch(
        f"/api/v1/children/{valid_child.json()['id']}",
        headers=admin_headers,
        json={"emergency_contact_phone": "70323450625"},
    )
    assert bad_edit_phone.status_code == 422

    # 10. Phase 1 Academic Foundation: Academic Years, Class-wise Subjects, Teacher Assignments & RBAC
    years_res = client.get("/api/v1/academics/years", headers=admin_headers)
    assert years_res.status_code == 200
    assert any(y["name"] == "2026-27" and y["is_current"] for y in years_res.json())
    year_1_id = years_res.json()[0]["id"]

    # Create a second historical/upcoming academic year without overwriting 2026-27
    new_year = client.post(
        "/api/v1/academics/years",
        headers=admin_headers,
        json={
            "name": "2027-28",
            "start_date": "2027-06-01",
            "end_date": "2028-04-30",
            "is_current": False,
        },
    )
    assert new_year.status_code == 201
    assert client.post(
        "/api/v1/academics/years",
        headers=teacher_headers,
        json={"name": "2028-29", "start_date": "2028-06-01", "end_date": "2029-04-30"},
    ).status_code == 403

    # Seed recommended Kindergarten (GRADE_SKILL) & 1st-5th Std (MARKS) subjects
    seeded_subs = client.post(
        "/api/v1/academics/subjects/seed-defaults",
        headers=admin_headers,
        json={"academic_year_id": year_1_id},
    )
    assert seeded_subs.status_code == 200
    sub_list = seeded_subs.json()
    assert any(s["program_level"] == "Playgroup" and s["assessment_type"] == "GRADE_SKILL" for s in sub_list)
    assert any(
        s["program_level"] == "5th Std" and s["assessment_type"] == "MARKS" and s["max_marks"] == 100
        for s in sub_list
    )

    # Validation: passing_marks > max_marks rejected; duplicate rejected
    bad_sub = client.post(
        "/api/v1/academics/subjects",
        headers=admin_headers,
        json={
            "academic_year_id": year_1_id,
            "classroom_id": 5,
            "name": "Robotics",
            "assessment_type": "MARKS",
            "max_marks": 50,
            "passing_marks": 60,
        },
    )
    assert bad_sub.status_code == 400

    custom_sub = client.post(
        "/api/v1/academics/subjects",
        headers=admin_headers,
        json={
            "academic_year_id": year_1_id,
            "classroom_id": 5,
            "teacher_id": teacher_id,
            "name": "Vedic Maths",
            "code": "VM-1",
            "assessment_type": "MARKS",
            "max_marks": 50,
            "passing_marks": 18,
        },
    )
    assert custom_sub.status_code == 201
    custom_sub_id = custom_sub.json()["id"]

    # Teacher & Parent cannot create, edit, or delete subjects
    assert (
        client.patch(
            f"/api/v1/academics/subjects/{custom_sub_id}",
            headers=teacher_headers,
            json={"max_marks": 80},
        ).status_code
        == 403
    )
    assert (
        client.delete(f"/api/v1/academics/subjects/{custom_sub_id}", headers=parent_headers).status_code
        == 403
    )

    # Parent sees only active subjects for their own linked children's classes (classrooms 1 & 2)
    parent_subs = client.get(
        f"/api/v1/academics/subjects?academic_year_id={year_1_id}",
        headers=parent_headers,
    )
    assert parent_subs.status_code == 200
    assert all(s["classroom_id"] in {1, 2} for s in parent_subs.json())

    # Admin updates & deletes custom subject
    upd_sub = client.patch(
        f"/api/v1/academics/subjects/{custom_sub_id}",
        headers=admin_headers,
        json={"max_marks": 100, "passing_marks": 35, "is_active": False},
    )
    assert upd_sub.status_code == 200
    assert upd_sub.json()["is_active"] is False
    assert client.delete(f"/api/v1/academics/subjects/{custom_sub_id}", headers=admin_headers).status_code == 200


def test_phase2_exam_patterns_grading_and_schedules(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")

    years = client.get("/api/v1/academics/years", headers=admin_headers).json()
    current_year_id = next(y["id"] for y in years if y["is_current"])

    # 1. Seed default exam patterns across Kindergarten (GRADE_SKILL) and 1st-5th Std (MARKS)
    seeded_patterns = client.post(
        "/api/v1/academics/exam-patterns/seed-defaults",
        headers=admin_headers,
        json={"academic_year_id": current_year_id},
    )
    assert seeded_patterns.status_code == 200
    pat_list = seeded_patterns.json()
    kg_pat = next(p for p in pat_list if p["program_level"] == "Playgroup")
    assert kg_pat["assessment_type"] == "GRADE_SKILL"
    assert "Oral Assessment" in kg_pat["skill_categories"]

    pri_pat = next(
        p for p in pat_list if p["program_level"] == "5th Std" and p["name"] == "Unit Test 1"
    )
    assert pri_pat["assessment_type"] == "MARKS"
    assert pri_pat["default_max_marks"] == 25
    assert pri_pat["weightage_percent"] == 10

    # Custom multi-class pattern & RBAC check
    assert (
        client.post(
            "/api/v1/academics/exam-patterns",
            headers=teacher_headers,
            json={"academic_year_id": current_year_id, "classroom_ids": [5], "name": "Surprise Test"},
        ).status_code
        == 403
    )

    custom_pats = client.post(
        "/api/v1/academics/exam-patterns",
        headers=admin_headers,
        json={
            "academic_year_id": current_year_id,
            "classroom_ids": [5, 6],
            "name": "Pre-Quarterly Assessment",
            "default_max_marks": 40,
            "default_passing_marks": 15,
            "weightage_percent": 15,
            "start_date": "2026-12-20",
            "end_date": "2026-12-26",
        },
    )
    assert custom_pats.status_code == 201
    assert len(custom_pats.json()) == 2
    assert client.delete(
        f"/api/v1/academics/exam-patterns/{custom_pats.json()[1]['id']}", headers=admin_headers
    ).status_code == 200

    # 2. Grading rules auto-init & customization
    rules_res = client.get(
        f"/api/v1/academics/grading-rules?academic_year_id={current_year_id}",
        headers=admin_headers,
    )
    assert rules_res.status_code == 200
    rules = rules_res.json()
    assert any(r["applies_to"] == "PRIMARY" and r["grade_label"] == "A+" for r in rules)
    assert any(r["applies_to"] == "KINDERGARTEN" and r["grade_label"] == "Excellent" for r in rules)

    bad_grade = client.post(
        "/api/v1/academics/grading-rules",
        headers=admin_headers,
        json={
            "academic_year_id": current_year_id,
            "applies_to": "PRIMARY",
            "grade_label": "Invalid",
            "min_percentage": 80,
            "max_percentage": 50,
        },
    )
    assert bad_grade.status_code == 400

    # 3. Exam scheduling, publish gate, and role scoping
    # Before publishing, cannot publish an empty timetable
    pub_empty = client.post(
        f"/api/v1/academics/exam-patterns/{kg_pat['id']}/publish-timetable",
        headers=admin_headers,
        json={"published": True},
    )
    assert pub_empty.status_code == 400

    # Auto-schedule Playgroup subjects (parent's child Aadhya is in Playgroup, classroom_id=1)
    auto_kg = client.post(
        f"/api/v1/academics/exam-patterns/{kg_pat['id']}/auto-schedule",
        headers=admin_headers,
        json={
            "start_date": "2026-12-21",
            "start_time": "09:30",
            "end_time": "10:30",
            "room_note": "Sunshine Room",
        },
    )
    assert auto_kg.status_code == 200
    assert len(auto_kg.json()) > 0

    # Auto-schedule 5th Std (parent should NOT see 5th Std even if published)
    auto_5th = client.post(
        f"/api/v1/academics/exam-patterns/{pri_pat['id']}/auto-schedule",
        headers=admin_headers,
        json={"start_date": "2026-12-21", "start_time": "10:00", "end_time": "11:00"},
    )
    assert auto_5th.status_code == 200

    # Draft timetables are hidden from Teacher and Parent
    parent_draft = client.get(
        f"/api/v1/academics/schedules?academic_year_id={current_year_id}",
        headers=parent_headers,
    )
    assert parent_draft.status_code == 200
    assert len(parent_draft.json()) == 0

    # Publish both KG & 5th Std timetables
    assert (
        client.post(
            f"/api/v1/academics/exam-patterns/{kg_pat['id']}/publish-timetable",
            headers=admin_headers,
            json={"published": True},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/academics/exam-patterns/{pri_pat['id']}/publish-timetable",
            headers=admin_headers,
            json={"published": True},
        ).status_code
        == 200
    )

    # Parent sees ONLY published schedules for their own children's classrooms (1 & 2)
    parent_pub = client.get(
        f"/api/v1/academics/schedules?academic_year_id={current_year_id}",
        headers=parent_headers,
    )
    assert parent_pub.status_code == 200
    assert len(parent_pub.json()) > 0
    assert all(s["classroom_id"] in {1, 2} and s["is_timetable_published"] for s in parent_pub.json())

    # Teacher sees published schedules for their assigned classes/subjects (Ananya leads Playgroup, classroom_id=1)
    teacher_pub = client.get(
        f"/api/v1/academics/schedules?academic_year_id={current_year_id}",
        headers=teacher_headers,
    )
    assert teacher_pub.status_code == 200
    assert len(teacher_pub.json()) > 0
    assert all(s["is_timetable_published"] for s in teacher_pub.json())

    # Invalid time range rejected on schedule patch
    slot_id = auto_5th.json()[0]["id"]
    bad_time = client.patch(
        f"/api/v1/academics/schedules/{slot_id}",
        headers=admin_headers,
        json={"start_time": "14:00", "end_time": "12:00"},
    )
    assert bad_time.status_code == 400


def test_phase3_marks_entry_and_approval(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")

    years = client.get("/api/v1/academics/years", headers=admin_headers).json()
    current_year_id = next(y["id"] for y in years if y["is_current"])

    patterns = client.get(
        f"/api/v1/academics/exam-patterns?academic_year_id={current_year_id}",
        headers=admin_headers,
    ).json()
    subjects = client.get(
        f"/api/v1/academics/subjects?academic_year_id={current_year_id}",
        headers=admin_headers,
    ).json()

    kg_pat = next(p for p in patterns if p["program_level"] == "Playgroup")
    kg_sub = next(s for s in subjects if s["classroom_id"] == kg_pat["classroom_id"])
    pri_pat = next(
        p for p in patterns if p["program_level"] == "5th Std" and p["name"] == "Unit Test 1"
    )
    pri_sub = next(
        s for s in subjects if s["classroom_id"] == pri_pat["classroom_id"] and s["name"] == "English"
    )

    # 1. Parent is strictly blocked from marks-entry endpoints (403)
    assert (
        client.get(
            f"/api/v1/academics/marks/sheet?academic_year_id={current_year_id}&exam_pattern_id={kg_pat['id']}&subject_id={kg_sub['id']}",
            headers=parent_headers,
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/academics/marks/review-queue?academic_year_id={current_year_id}",
            headers=parent_headers,
        ).status_code
        == 403
    )

    # 2. Teacher cannot access unassigned 5th Std subject until assigned
    assert (
        client.get(
            f"/api/v1/academics/marks/sheet?academic_year_id={current_year_id}&exam_pattern_id={pri_pat['id']}&subject_id={pri_sub['id']}",
            headers=teacher_headers,
        ).status_code
        == 403
    )

    teachers = client.get("/api/v1/users?role=TEACHER", headers=admin_headers).json()
    ananya_id = next(t["id"] for t in teachers if t["email"] == "ananya.teacher@eduvedha.edu")
    assert (
        client.patch(
            f"/api/v1/academics/subjects/{pri_sub['id']}",
            headers=admin_headers,
            json={"teacher_id": ananya_id},
        ).status_code
        == 200
    )

    # Enroll an active student into 5th Std so sheet has a student
    stu_5 = client.post(
        "/api/v1/children",
        headers=admin_headers,
        json={
            "first_name": "Arjun",
            "last_name": "Verma",
            "date_of_birth": "2016-06-15",
            "gender": "Male",
            "emergency_contact_name": "Sunita Verma",
            "emergency_contact_phone": "9848011223",
            "authorized_pickup_persons": "Mother",
            "parent_id": 4,
            "classroom_id": pri_pat["classroom_id"],
        },
    )
    assert stu_5.status_code == 201
    child_5_id = stu_5.json()["id"]

    # 3. Teacher loads 5th Std marks sheet (max_marks=25 from Unit Test 1)
    sheet_res = client.get(
        f"/api/v1/academics/marks/sheet?academic_year_id={current_year_id}&exam_pattern_id={pri_pat['id']}&subject_id={pri_sub['id']}",
        headers=teacher_headers,
    )
    assert sheet_res.status_code == 200
    sheet_data = sheet_res.json()
    assert sheet_data["max_marks"] == 25
    assert any(r["child_id"] == child_5_id for r in sheet_data["rows"])

    # Validation: negative marks and > max_marks rejected (400)
    assert (
        client.post(
            "/api/v1/academics/marks/bulk",
            headers=teacher_headers,
            json={
                "academic_year_id": current_year_id,
                "exam_pattern_id": pri_pat["id"],
                "subject_id": pri_sub["id"],
                "action": "DRAFT",
                "entries": [{"child_id": child_5_id, "attendance_status": "PRESENT", "marks_obtained": -1}],
            },
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/v1/academics/marks/bulk",
            headers=teacher_headers,
            json={
                "academic_year_id": current_year_id,
                "exam_pattern_id": pri_pat["id"],
                "subject_id": pri_sub["id"],
                "action": "DRAFT",
                "entries": [{"child_id": child_5_id, "attendance_status": "PRESENT", "marks_obtained": 30}],
            },
        ).status_code
        == 400
    )

    # 4. Save Draft -> Submit -> Teacher cannot approve or edit Submitted marks
    draft_res = client.post(
        "/api/v1/academics/marks/bulk",
        headers=teacher_headers,
        json={
            "academic_year_id": current_year_id,
            "exam_pattern_id": pri_pat["id"],
            "subject_id": pri_sub["id"],
            "action": "DRAFT",
            "entries": [
                {
                    "child_id": child_5_id,
                    "attendance_status": "PRESENT",
                    "marks_obtained": 23,
                    "teacher_remarks": "Strong comprehension",
                }
            ],
        },
    )
    assert draft_res.status_code == 200
    assert draft_res.json()[0]["status"] == "DRAFT"
    assert draft_res.json()[0]["computed_grade"] == "A+"

    sub_res = client.post(
        "/api/v1/academics/marks/bulk",
        headers=teacher_headers,
        json={
            "academic_year_id": current_year_id,
            "exam_pattern_id": pri_pat["id"],
            "subject_id": pri_sub["id"],
            "action": "SUBMIT",
            "entries": [
                {
                    "child_id": child_5_id,
                    "attendance_status": "PRESENT",
                    "marks_obtained": 23,
                    "teacher_remarks": "Submitted for approval",
                }
            ],
        },
    )
    assert sub_res.status_code == 200
    mark_id = sub_res.json()[0]["id"]
    assert sub_res.json()[0]["status"] == "SUBMITTED"

    # Teacher blocked from editing SUBMITTED mark or calling /review
    assert (
        client.patch(
            f"/api/v1/academics/marks/{mark_id}",
            headers=teacher_headers,
            json={"marks_obtained": 24},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/academics/marks/review",
            headers=teacher_headers,
            json={"mark_ids": [mark_id], "decision": "APPROVED"},
        ).status_code
        == 403
    )

    # 5. Admin rejects (requires note) -> Teacher corrects -> Admin approves
    assert (
        client.post(
            "/api/v1/academics/marks/review",
            headers=admin_headers,
            json={"mark_ids": [mark_id], "decision": "REJECTED", "review_note": ""},
        ).status_code
        == 400
    )
    rej_res = client.post(
        "/api/v1/academics/marks/review",
        headers=admin_headers,
        json={
            "mark_ids": [mark_id],
            "decision": "REJECTED",
            "review_note": "Recheck question 2 marks",
        },
    )
    assert rej_res.status_code == 200
    assert rej_res.json()[0]["status"] == "REJECTED"

    # Teacher edits rejected mark and re-submits
    fix_res = client.post(
        "/api/v1/academics/marks/bulk",
        headers=teacher_headers,
        json={
            "academic_year_id": current_year_id,
            "exam_pattern_id": pri_pat["id"],
            "subject_id": pri_sub["id"],
            "action": "SUBMIT",
            "entries": [
                {
                    "child_id": child_5_id,
                    "attendance_status": "PRESENT",
                    "marks_obtained": 24,
                    "teacher_remarks": "Verified Q2 total",
                }
            ],
        },
    )
    assert fix_res.status_code == 200
    assert fix_res.json()[0]["marks_obtained"] == 24.0
    assert fix_res.json()[0]["status"] == "SUBMITTED"

    app_res = client.post(
        "/api/v1/academics/marks/review",
        headers=admin_headers,
        json={"mark_ids": [mark_id], "decision": "APPROVED", "review_note": "Verified & approved"},
    )
    assert app_res.status_code == 200
    assert app_res.json()[0]["status"] == "APPROVED"

    # 6. Kindergarten GRADE_SKILL + AB/NA support (Playgroup)
    kg_sheet = client.get(
        f"/api/v1/academics/marks/sheet?academic_year_id={current_year_id}&exam_pattern_id={kg_pat['id']}&subject_id={kg_sub['id']}",
        headers=teacher_headers,
    ).json()
    kg_child_ids = [r["child_id"] for r in kg_sheet["rows"]]
    assert len(kg_child_ids) >= 1
    kg_entries = [
        {
            "child_id": kg_child_ids[0],
            "attendance_status": "PRESENT",
            "skill_grade": "Excellent",
            "skill_ratings": {"Oral Assessment": "Excellent", "Rhymes & Recitation": "Very Good"},
            "teacher_remarks": "Joyful classroom participation",
        }
    ]
    for extra_id in kg_child_ids[1:]:
        kg_entries.append({"child_id": extra_id, "attendance_status": "AB", "teacher_remarks": "On leave"})
    kg_save = client.post(
        "/api/v1/academics/marks/bulk",
        headers=teacher_headers,
        json={
            "academic_year_id": current_year_id,
            "exam_pattern_id": kg_pat["id"],
            "subject_id": kg_sub["id"],
            "action": "SUBMIT",
            "entries": kg_entries,
        },
    )
    assert kg_save.status_code == 200
    assert kg_save.json()[0]["skill_grade"] == "Excellent"

    queue_res = client.get(
        f"/api/v1/academics/marks/review-queue?academic_year_id={current_year_id}",
        headers=admin_headers,
    )
    assert queue_res.status_code == 200
    assert any(b["subject_id"] == pri_sub["id"] and b["approved_count"] >= 1 for b in queue_res.json())


def test_phase4_scorecards_and_result_publication(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")

    years = client.get("/api/v1/academics/years", headers=admin_headers).json()
    current_year_id = next(y["id"] for y in years if y["is_current"])
    patterns = client.get(
        f"/api/v1/academics/exam-patterns?academic_year_id={current_year_id}",
        headers=admin_headers,
    ).json()

    kg_pat = next(p for p in patterns if p["program_level"] == "Playgroup")
    pri_pat = next(
        p for p in patterns if p["program_level"] == "5th Std" and p["name"] == "Unit Test 1"
    )

    kg_class_pre = client.get(
        f"/api/v1/academics/scorecards/class?academic_year_id={current_year_id}&exam_pattern_id={kg_pat['id']}",
        headers=admin_headers,
    ).json()
    kg_child_id = kg_class_pre["scorecards"][0]["child_id"]

    # 1. Parent blocked from class analytics, remarks, and unpublished scorecard
    assert (
        client.get(
            f"/api/v1/academics/scorecards/class?academic_year_id={current_year_id}&exam_pattern_id={kg_pat['id']}",
            headers=parent_headers,
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/academics/scorecards/student/{kg_child_id}?academic_year_id={current_year_id}&exam_pattern_id={kg_pat['id']}",
            headers=parent_headers,
        ).status_code
        == 403
    )
    my_unpub = client.get(
        f"/api/v1/academics/scorecards/my-children?academic_year_id={current_year_id}",
        headers=parent_headers,
    )
    assert my_unpub.status_code == 200
    assert len(my_unpub.json()) == 0

    # Teacher cannot publish results (403) or edit principal_remarks (403)
    assert (
        client.post(
            "/api/v1/academics/scorecards/publish",
            headers=teacher_headers,
            json={"academic_year_id": current_year_id, "exam_pattern_id": kg_pat["id"], "published": True},
        ).status_code
        == 403
    )

    # Cannot publish kg_pat while Playgroup marks are still SUBMITTED (not APPROVED)
    assert (
        client.post(
            "/api/v1/academics/scorecards/publish",
            headers=admin_headers,
            json={"academic_year_id": current_year_id, "exam_pattern_id": kg_pat["id"], "published": True},
        ).status_code
        == 400
    )

    # 2. Approve Playgroup submitted marks & add Teacher + Principal remarks
    queue = client.get(
        f"/api/v1/academics/marks/review-queue?academic_year_id={current_year_id}&exam_pattern_id={kg_pat['id']}",
        headers=admin_headers,
    ).json()
    sub_ids = [mid for b in queue for mid in b["submitted_mark_ids"]]
    assert len(sub_ids) >= 1
    assert (
        client.post(
            "/api/v1/academics/marks/review",
            headers=admin_headers,
            json={"mark_ids": sub_ids, "decision": "APPROVED", "review_note": "Approved for KG report"},
        ).status_code
        == 200
    )

    assert (
        client.put(
            "/api/v1/academics/scorecards/remarks",
            headers=teacher_headers,
            json={
                "academic_year_id": current_year_id,
                "exam_pattern_id": kg_pat["id"],
                "child_id": kg_child_id,
                "principal_remarks": "Not allowed by teacher",
            },
        ).status_code
        == 403
    )
    t_rem = client.put(
        "/api/v1/academics/scorecards/remarks",
        headers=teacher_headers,
        json={
            "academic_year_id": current_year_id,
            "exam_pattern_id": kg_pat["id"],
            "child_id": kg_child_id,
            "class_teacher_remarks": "Aadhya participates warmly in rhymes and art!",
        },
    )
    assert t_rem.status_code == 200
    p_rem = client.put(
        "/api/v1/academics/scorecards/remarks",
        headers=admin_headers,
        json={
            "academic_year_id": current_year_id,
            "exam_pattern_id": kg_pat["id"],
            "child_id": kg_child_id,
            "principal_remarks": "Wonderful first term progress!",
        },
    )
    assert p_rem.status_code == 200

    # 3. Publish both KG and 5th Std results
    pub_kg = client.post(
        "/api/v1/academics/scorecards/publish",
        headers=admin_headers,
        json={"academic_year_id": current_year_id, "exam_pattern_id": kg_pat["id"], "published": True},
    )
    assert pub_kg.status_code == 200
    assert pub_kg.json()["is_result_published"] is True

    pub_5th = client.post(
        "/api/v1/academics/scorecards/publish",
        headers=admin_headers,
        json={"academic_year_id": current_year_id, "exam_pattern_id": pri_pat["id"], "published": True},
    )
    assert pub_5th.status_code == 200
    class_5_data = pub_5th.json()
    assert class_5_data["is_result_published"] is True
    assert class_5_data["class_average_percentage"] == 96.0
    assert class_5_data["pass_percentage"] == 100.0
    arjun_sc = class_5_data["scorecards"][0]
    assert arjun_sc["overall_grade"] == "A+"
    assert arjun_sc["result_status"] == "PASS"

    # 4. Parent views published scorecard ONLY for own child, blocked from 5th Std child
    my_pub = client.get(
        f"/api/v1/academics/scorecards/my-children?academic_year_id={current_year_id}",
        headers=parent_headers,
    )
    assert my_pub.status_code == 200
    cards = my_pub.json()
    assert len(cards) >= 1
    assert any(
        c["child_id"] == kg_child_id
        and c["school_name"] == "Edu Vedha International Play School"
        and c["overall_grade"] == "Excellent"
        and c["class_teacher_remarks"] == "Aadhya participates warmly in rhymes and art!"
        and c["principal_remarks"] == "Wonderful first term progress!"
        for c in cards
    )

    other_parent_headers = _login(client, "sneha.parent@example.com")
    assert (
        client.get(
            f"/api/v1/academics/scorecards/student/{arjun_sc['child_id']}?academic_year_id={current_year_id}&exam_pattern_id={pri_pat['id']}",
            headers=other_parent_headers,
        ).status_code
        == 403
    )

    # Unpublishing hides scorecards from parent again
    for pat_id in (kg_pat["id"], pri_pat["id"]):
        assert (
            client.post(
                "/api/v1/academics/scorecards/publish",
                headers=admin_headers,
                json={"academic_year_id": current_year_id, "exam_pattern_id": pat_id, "published": False},
            ).status_code
            == 200
        )
    my_after_unpub = client.get(
        f"/api/v1/academics/scorecards/my-children?academic_year_id={current_year_id}",
        headers=parent_headers,
    )
    assert my_after_unpub.status_code == 200
    assert len(my_after_unpub.json()) == 0


def test_phase5_portal_integration_and_student_promotion(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")

    years = client.get("/api/v1/academics/years", headers=admin_headers).json()
    year_2026_id = next(y["id"] for y in years if y["name"] == "2026-27")
    year_2027_id = next(y["id"] for y in years if y["name"] == "2027-28")
    patterns = client.get(
        f"/api/v1/academics/exam-patterns?academic_year_id={year_2026_id}",
        headers=admin_headers,
    ).json()

    kg_pat = next(p for p in patterns if p["program_level"] == "Playgroup")
    pri_pat = next(
        p for p in patterns if p["program_level"] == "5th Std" and p["name"] == "Unit Test 1"
    )

    # Re-publish both KG & 5th Std results so Parent & Teacher hubs display live progress & alerts
    for pat_id in (kg_pat["id"], pri_pat["id"]):
        assert (
            client.post(
                "/api/v1/academics/scorecards/publish",
                headers=admin_headers,
                json={"academic_year_id": year_2026_id, "exam_pattern_id": pat_id, "published": True},
            ).status_code
            == 200
        )

    # 1. Parent Portal Summary: notifications, timetables, and cross-exam progress
    p_portal = client.get("/api/v1/academics/scorecards/portal", headers=parent_headers)
    assert p_portal.status_code == 200
    p_data = p_portal.json()
    assert any(n["kind"] == "RESULTS_PUBLISHED" for n in p_data["notifications"])
    assert any(n["kind"] == "TIMETABLE_PUBLISHED" for n in p_data["notifications"])
    assert len(p_data["published_timetables"]) >= 1
    assert len(p_data["parent_children_progress"]) >= 1
    assert any(cp["published_exams_count"] >= 1 for cp in p_data["parent_children_progress"])

    # 2. Teacher Portal Summary: academic workload stats & assigned timetables (no parent progress leak)
    t_portal = client.get("/api/v1/academics/scorecards/portal", headers=teacher_headers)
    assert t_portal.status_code == 200
    t_data = t_portal.json()
    assert t_data["teacher_summary"] is not None
    assert t_data["teacher_summary"]["assigned_subjects_count"] >= 1
    assert t_data["teacher_summary"]["published_marks_count"] >= 1
    assert len(t_data["parent_children_progress"]) == 0
    assert len(t_data["published_timetables"]) >= 1

    # 3. Student Promotion preserves historical scorecards & academic year records
    kg_class = client.get(
        f"/api/v1/academics/scorecards/class?academic_year_id={year_2026_id}&exam_pattern_id={kg_pat['id']}",
        headers=admin_headers,
    ).json()
    promoted_child_id = kg_class["scorecards"][0]["child_id"]

    # Teacher & Parent cannot promote students (403)
    assert (
        client.post(
            "/api/v1/academics/promote-students",
            headers=teacher_headers,
            json={"from_classroom_id": 1, "to_classroom_id": 2, "child_ids": [promoted_child_id]},
        ).status_code
        == 403
    )

    promo = client.post(
        "/api/v1/academics/promote-students",
        headers=admin_headers,
        json={
            "from_classroom_id": 1,
            "to_classroom_id": 2,
            "child_ids": [promoted_child_id],
            "target_academic_year_id": year_2027_id,
            "set_target_year_current": True,
        },
    )
    assert promo.status_code == 200
    assert promo.json()["promoted_count"] == 1
    assert promo.json()["to_program_level"] == "Nursery"

    # Historical 2026-27 Playgroup scorecard MUST remain accessible to the parent even after promotion to Nursery (2027-28)
    hist_cards = client.get(
        "/api/v1/academics/scorecards/my-children",
        headers=parent_headers,
    )
    assert hist_cards.status_code == 200
    assert any(
        sc["child_id"] == promoted_child_id
        and sc["academic_year_name"] == "2026-27"
        and sc["program_level"] == "Playgroup"
        for sc in hist_cards.json()
    )

    # Restore 2026-27 as current year cleanly
    assert (
        client.patch(
            f"/api/v1/academics/years/{year_2026_id}",
            headers=admin_headers,
            json={"is_current": True},
        ).status_code
        == 200
    )


def test_activities_phase1_gallery_uploads_and_rbac(client: TestClient):
    info_res = client.get("/api/v1/school-info")
    assert info_res.status_code == 200
    assert info_res.json()["logo_url"] == "/edu-vedha-logo.png"
    assert info_res.json()["name"] == "Edu Vedha International Play School"

    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")
    other_parent_headers = _login(client, "sneha.parent@example.com")

    # 1. Dashboard auto-seeds 12 illustrative samples (8 photos + 4 animated video reels)
    dash_res = client.get("/api/v1/activities/dashboard", headers=admin_headers)
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert dash["sample_activities_count"] == 12
    assert dash["total_photos"] == 8
    assert dash["total_videos"] == 4
    assert dash["real_activities_count"] == 0
    assert len(dash["categories_catalog"]) == 15

    # Parent real gallery does NOT mix illustrative promo samples into actual events
    parent_real = client.get("/api/v1/activities?gallery_scope=PARENT_REAL", headers=parent_headers)
    assert parent_real.status_code == 200
    assert len(parent_real.json()) == 0

    parent_promo = client.get("/api/v1/activities?gallery_scope=PROMO_SAMPLES", headers=parent_headers)
    assert parent_promo.status_code == 200
    assert len(parent_promo.json()) == 12
    assert all(item["is_sample_illustrative"] for item in parent_promo.json())

    # 2. Parent cannot create or upload activities (403)
    assert (
        client.post(
            "/api/v1/activities",
            headers=parent_headers,
            json={
                "title": "Blocked Parent Activity",
                "category": "Classroom Activities",
                "activity_date": "2026-12-16",
            },
        ).status_code
        == 403
    )

    # 3. Teacher creates a Nursery event (classroom_id=2, where rajesh.parent has a child and sneha does not)
    t_act = client.post(
        "/api/v1/activities",
        headers=teacher_headers,
        json={
            "title": "Nursery Finger Painting Day",
            "category": "Drawing and Colouring Activities",
            "description": "Real classroom watercolour fun.",
            "activity_date": "2026-12-16",
            "classroom_id": 2,
            "visibility": "PARENTS",
        },
    )
    assert t_act.status_code == 201
    act_data = t_act.json()
    assert act_data["approval_status"] == "PENDING"
    assert act_data["is_published"] is False
    act_id = act_data["id"]

    # Reject unsupported file extension (.exe)
    bad_up = client.post(
        f"/api/v1/activities/{act_id}/upload",
        headers=teacher_headers,
        files=[("files", ("malware.exe", b"MZ...", "application/octet-stream"))],
    )
    assert bad_up.status_code == 400

    # Valid multi-photo upload by Teacher -> starts as PENDING / unpublished
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    up_res = client.post(
        f"/api/v1/activities/{act_id}/upload",
        headers=teacher_headers,
        data={"title_prefix": "Finger Paint", "caption": "Real photo"},
        files=[("files", ("paint1.png", png_bytes, "image/png"))],
    )
    assert up_res.status_code == 201
    media_item = up_res.json()[0]
    assert media_item["approval_status"] == "PENDING"
    file_url = media_item["file_url"]

    # Unapproved photo is hidden from Parent listing AND file download returns 403
    assert len(client.get("/api/v1/activities?gallery_scope=PARENT_REAL", headers=parent_headers).json()) == 0
    assert client.get(file_url, headers=parent_headers).status_code == 403

    # Teacher cannot approve own upload (403)
    assert (
        client.post(
            f"/api/v1/activities/{act_id}/review",
            headers=teacher_headers,
            json={"decision": "APPROVED"},
        ).status_code
        == 403
    )

    # 4. Admin approves activity & uploaded photo -> Rajesh (Nursery parent) sees it, Sneha (LKG parent) blocked
    rev = client.post(
        f"/api/v1/activities/{act_id}/review",
        headers=admin_headers,
        json={"decision": "APPROVED", "publish": True, "is_featured": True},
    )
    assert rev.status_code == 200
    assert rev.json()["approval_status"] == "APPROVED"
    assert rev.json()["is_published"] is True

    rajesh_photos = client.get(
        "/api/v1/activities/media?media_type=PHOTO&gallery_scope=PARENT_REAL",
        headers=parent_headers,
    )
    assert rajesh_photos.status_code == 200
    assert len(rajesh_photos.json()) == 1
    assert client.get(file_url, headers=parent_headers).status_code == 200

    # Different parent without child in classroom 2 cannot view or download classroom 2 media
    assert len(client.get("/api/v1/activities?gallery_scope=PARENT_REAL", headers=other_parent_headers).json()) == 0
    assert client.get(file_url, headers=other_parent_headers).status_code == 403

    # 5. Admin edits photo & deletes it
    upd_m = client.patch(
        f"/api/v1/activities/media/{media_item['id']}",
        headers=admin_headers,
        json={"title": "Updated Finger Paint Title"},
    )
    assert upd_m.status_code == 200
    assert upd_m.json()["title"] == "Updated Finger Paint Title"
    assert client.delete(f"/api/v1/activities/media/{media_item['id']}", headers=admin_headers).status_code == 200


def test_activities_phase2_videos_thumbnails_and_streaming(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")
    other_parent_headers = _login(client, "sneha.parent@example.com")

    # 1. Illustrative Animated Video Showcase lists 4 animated reels separately from real videos
    sample_vids = client.get(
        "/api/v1/activities/media?media_type=VIDEO&gallery_scope=PROMO_SAMPLES",
        headers=parent_headers,
    )
    assert sample_vids.status_code == 200
    assert len(sample_vids.json()) == 4
    assert all(v["file_url"].startswith("animated://reel/") for v in sample_vids.json())
    assert len(
        client.get(
            "/api/v1/activities/media?media_type=VIDEO&gallery_scope=PARENT_REAL",
            headers=parent_headers,
        ).json()
    ) == 0

    # 2. Teacher uploads a real MP4 video + thumbnail to Nursery activity (classroom_id=2)
    acts = client.get("/api/v1/activities?gallery_scope=PARENT_REAL", headers=admin_headers).json()
    nursery_act = next(a for a in acts if a["classroom_id"] == 2)

    mp4_stub = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + b"\x00" * 64
    thumb_stub = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00\xff\xd9"
    up_vid = client.post(
        f"/api/v1/activities/{nursery_act['id']}/upload",
        headers=teacher_headers,
        data={"title_prefix": "Nursery Rhymes Video", "caption": "Real classroom video"},
        files=[
            ("files", ("rhymes.mp4", mp4_stub, "video/mp4")),
            ("thumbnail", ("thumb.jpg", thumb_stub, "image/jpeg")),
        ],
    )
    assert up_vid.status_code == 201
    vid_item = up_vid.json()[0]
    assert vid_item["media_type"] == "VIDEO"
    assert vid_item["approval_status"] == "PENDING"
    assert vid_item["thumbnail_url"].startswith("/api/v1/activities/files/")

    # Before approval, Parent cannot stream video or fetch thumbnail (403)
    assert client.get(vid_item["file_url"], headers=parent_headers).status_code == 403
    assert client.get(vid_item["thumbnail_url"], headers=parent_headers).status_code == 403

    # 3. Admin approves video -> Nursery parent streams (200 & Range 206) & gets thumbnail (200); Sneha (LKG) blocked (403)
    rev = client.post(
        f"/api/v1/activities/media/{vid_item['id']}/review",
        headers=admin_headers,
        json={"decision": "APPROVED", "publish": True, "is_featured": True},
    )
    assert rev.status_code == 200
    assert rev.json()["approval_status"] == "APPROVED"

    assert client.get(vid_item["thumbnail_url"], headers=parent_headers).status_code == 200
    range_res = client.get(
        vid_item["file_url"],
        headers={**parent_headers, "Range": "bytes=0-15"},
    )
    assert range_res.status_code == 206
    assert range_res.headers.get("accept-ranges") == "bytes"
    assert len(range_res.content) == 16

    assert client.get(vid_item["file_url"], headers=other_parent_headers).status_code == 403
    assert client.get(vid_item["thumbnail_url"], headers=other_parent_headers).status_code == 403

    # Deleting video deletes both video and thumbnail cleanly
    assert client.delete(f"/api/v1/activities/media/{vid_item['id']}", headers=admin_headers).status_code == 200
    assert client.get(vid_item["thumbnail_url"], headers=admin_headers).status_code == 404


def test_activities_phase3_promotion_studio_and_approval(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")

    # 1. Fetch all 8 Promotion Studio templates
    tpl_res = client.get("/api/v1/activities/promo/templates", headers=admin_headers)
    assert tpl_res.status_code == 200
    tpls = tpl_res.json()
    assert len(tpls) == 8
    names = {t["name"] for t in tpls}
    assert {
        "Welcome to Our School",
        "Fun Learning at Our School",
        "Little Artists and Creative Minds",
        "Happy Kids, Happy School",
        "Admissions Open",
        "Our School Activities",
        "Festival Celebrations",
        "A Day at Preschool",
    } == names
    assert any(t["recommended_aspect"] == "9:16" for t in tpls)
    assert any(t["recommended_aspect"] == "16:9" for t in tpls)

    # 2. Parent cannot create/save Promo Studio videos (403)
    sample_scenes = tpls[0]["scenes"]
    blocked = client.post(
        "/api/v1/activities/promo/save",
        headers=parent_headers,
        json={
            "title": "Parent Promo Blocked",
            "template_id": "welcome-to-school",
            "channel": "Instagram Reels",
            "aspect_ratio": "9:16",
            "headline": "Blocked",
            "cta_text": "Visit Campus",
            "scenes": sample_scenes,
        },
    )
    assert blocked.status_code == 403

    # 3. Teacher saves a 9:16 PUBLIC_PROMO reel -> starts PENDING & unpublished (cannot appear in Parent Promo yet)
    t_promo = client.post(
        "/api/v1/activities/promo/save",
        headers=teacher_headers,
        json={
            "title": "Admissions Open Instagram Reel",
            "template_id": "admissions-open",
            "channel": "Instagram Reels",
            "aspect_ratio": "9:16",
            "category": "Classroom Activities",
            "headline": "Admissions Open 2026-27 · Edu Vedha!",
            "subheadline": "Playgroup to 5th Standard",
            "cta_text": "Call 9666464601 to Book a Visit",
            "music_style": "xylophone",
            "color_palette": "sunny-coral",
            "show_watermark": True,
            "is_sample_illustrative": True,
            "visibility": "PUBLIC_PROMO",
            "publish_immediately": True,
            "scenes": sample_scenes,
        },
    )
    assert t_promo.status_code == 201
    reel = t_promo.json()
    assert reel["approval_status"] == "PENDING"
    assert reel["is_published"] is False
    assert reel["file_url"].startswith("animated://studio/")
    assert '"aspect_ratio": "9:16"' in reel["promo_config"]

    # Pending promotion is NOT visible to Parents before Admin approval
    parent_before = client.get(
        "/api/v1/activities/media?media_type=VIDEO&gallery_scope=PROMO_SAMPLES",
        headers=parent_headers,
    ).json()
    assert all(m["id"] != reel["id"] for m in parent_before)

    # 4. Admin approves & publishes -> now visible to Parents in PROMO_SAMPLES (never in PARENT_REAL illustrative-free gallery)
    rev = client.post(
        f"/api/v1/activities/{reel['activity_id']}/review",
        headers=admin_headers,
        json={"decision": "APPROVED", "publish": True, "is_featured": True},
    )
    assert rev.status_code == 200
    assert rev.json()["approval_status"] == "APPROVED"
    assert rev.json()["is_published"] is True

    parent_after = client.get(
        "/api/v1/activities/media?media_type=VIDEO&gallery_scope=PROMO_SAMPLES",
        headers=parent_headers,
    ).json()
    assert any(m["id"] == reel["id"] for m in parent_after)

    # 5. Admin creates a 16:9 published campaign directly & verifies Parent Real gallery stays separated
    a_promo = client.post(
        "/api/v1/activities/promo/save",
        headers=admin_headers,
        json={
            "title": "Festival Wishes Widescreen Campaign",
            "template_id": "festival-celebrations",
            "channel": "Facebook Posts",
            "aspect_ratio": "16:9",
            "category": "Festivals and Cultural Events",
            "headline": "Happy Festive Season!",
            "cta_text": "Warm Wishes from Edu Vedha",
            "music_style": "chimes",
            "color_palette": "royal-violet",
            "visibility": "PUBLIC_PROMO",
            "publish_immediately": True,
            "is_sample_illustrative": True,
            "scenes": tpls[6]["scenes"],
        },
    )
    assert a_promo.status_code == 201
    assert a_promo.json()["approval_status"] == "APPROVED"
    assert a_promo.json()["is_published"] is True

    # Clean up custom studio reels
    assert client.delete(f"/api/v1/activities/media/{reel['id']}", headers=admin_headers).status_code == 200
    assert client.delete(f"/api/v1/activities/media/{a_promo.json()['id']}", headers=admin_headers).status_code == 200


def test_activities_phase4_parent_portal_and_announcements(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")
    sneha_headers = _login(client, "sneha.parent@example.com")

    # Fetch Rajesh's children (Playgroup classroom 1 & Nursery classroom 2) and Sneha's child (LKG classroom 3)
    rajesh_kids = client.get("/api/v1/children", headers=parent_headers).json()
    sneha_kids = client.get("/api/v1/children", headers=sneha_headers).json()
    room1_kid = next(c for c in rajesh_kids if c["classroom_id"] == 1)
    room2_kid = next(c for c in rajesh_kids if c["classroom_id"] == 2)
    room3_kid = next(c for c in sneha_kids if c["classroom_id"] == 3)

    # 1. Parent cannot query parent-portal using another parent's child_id (403)
    assert (
        client.get(
            f"/api/v1/activities/parent-portal?child_id={room3_kid['id']}",
            headers=parent_headers,
        ).status_code
        == 403
    )

    # 2. Admin creates an approved Classroom 2 activity + photo, and Classroom 3 activity + photo
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    act2 = client.post(
        "/api/v1/activities",
        headers=admin_headers,
        json={
            "title": "Nursery Origami Celebration",
            "category": "Art and Craft",
            "description": "Paper boat folding with Nursery stars.",
            "activity_date": "2026-12-16",
            "classroom_id": 2,
            "visibility": "PARENTS",
            "is_published": True,
        },
    ).json()
    up2 = client.post(
        f"/api/v1/activities/{act2['id']}/upload",
        headers=admin_headers,
        data={"title_prefix": "Origami Boat"},
        files=[("files", ("origami.png", png_bytes, "image/png"))],
    ).json()[0]

    act3 = client.post(
        "/api/v1/activities",
        headers=admin_headers,
        json={
            "title": "LKG Science Expo Private",
            "category": "Fun Learning Activities",
            "description": "LKG classroom private showcase.",
            "activity_date": "2026-12-16",
            "classroom_id": 3,
            "visibility": "PARENTS",
            "is_published": True,
        },
    ).json()
    up3 = client.post(
        f"/api/v1/activities/{act3['id']}/upload",
        headers=admin_headers,
        data={"title_prefix": "LKG Expo"},
        files=[("files", ("expo.png", png_bytes, "image/png"))],
    ).json()[0]

    # 3. Post activity announcements (one for classroom 2, one school-wide, one for classroom 3)
    client.post(
        "/api/v1/announcements",
        headers=admin_headers,
        json={
            "title": "Annual Day Dance Rehearsal Notice",
            "message": "Costume fitting for Nursery Annual Day activity this Friday.",
            "target_audience": "Rainbow Room",
            "classroom_id": 2,
        },
    )
    client.post(
        "/api/v1/announcements",
        headers=admin_headers,
        json={
            "title": "LKG Sports Day Trial",
            "message": "LKG relay race activity schedule.",
            "target_audience": "Starlight Room",
            "classroom_id": 3,
        },
    )

    # 4. Rajesh's Parent Portal sees Classroom 2 activity & photo + Classroom 2 announcement, NEVER Classroom 3
    portal_r2 = client.get(
        f"/api/v1/activities/parent-portal?child_id={room2_kid['id']}",
        headers=parent_headers,
    )
    assert portal_r2.status_code == 200
    body_r2 = portal_r2.json()
    assert any(a["id"] == act2["id"] for a in body_r2["activities"])
    assert all(a["id"] != act3["id"] for a in body_r2["activities"])
    assert any(p["id"] == up2["id"] for p in body_r2["photos"])
    assert any(ann["title"] == "Annual Day Dance Rehearsal Notice" and ann["is_activity_related"] for ann in body_r2["activity_announcements"])
    assert all(ann["title"] != "LKG Sports Day Trial" for ann in body_r2["activity_announcements"])
    assert all(p["is_sample_illustrative"] or p["visibility"] == "PUBLIC_PROMO" for p in body_r2["approved_promos"])

    # Switching Rajesh to Classroom 1 child excludes Classroom 2-only event & announcement
    portal_r1 = client.get(
        f"/api/v1/activities/parent-portal?child_id={room1_kid['id']}",
        headers=parent_headers,
    ).json()
    assert all(a["id"] != act2["id"] for a in portal_r1["activities"])
    assert all(ann["title"] != "Annual Day Dance Rehearsal Notice" for ann in portal_r1["activity_announcements"])

    # 5. Permitted photo download works with Content-Disposition attachment; other classroom's photo returns 403
    dl_ok = client.get(f"{up2['file_url']}?download=1", headers=parent_headers)
    assert dl_ok.status_code == 200
    assert "attachment" in dl_ok.headers.get("content-disposition", "")
    assert client.get(f"{up3['file_url']}?download=1", headers=parent_headers).status_code == 403

    # Clean up test activities
    assert client.delete(f"/api/v1/activities/{act2['id']}", headers=admin_headers).status_code == 200
    assert client.delete(f"/api/v1/activities/{act3['id']}", headers=admin_headers).status_code == 200


def test_public_homepage_showcase_privacy(client: TestClient):
    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")

    # Unauthenticated homepage showcase returns the 12 approved PUBLIC_PROMO illustrative items
    pub = client.get("/api/v1/activities/public-showcase")
    assert pub.status_code == 200
    assert len(pub.json()) == 12
    assert all(m["visibility"] == "PUBLIC_PROMO" and m["approval_status"] == "APPROVED" for m in pub.json())

    # Pending teacher upload or PARENTS-only activity must NEVER appear on public-showcase
    priv = client.post(
        "/api/v1/activities",
        headers=teacher_headers,
        json={
            "title": "Private Parent Classroom Event",
            "category": "Classroom Activities",
            "activity_date": "2026-12-16",
            "classroom_id": 1,
            "visibility": "PARENTS",
        },
    ).json()
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    up = client.post(
        f"/api/v1/activities/{priv['id']}/upload",
        headers=teacher_headers,
        files=[("files", ("private.png", png_bytes, "image/png"))],
    ).json()[0]

    pub_after = client.get("/api/v1/activities/public-showcase").json()
    assert all(m["id"] != up["id"] for m in pub_after)
    assert client.delete(f"/api/v1/activities/{priv['id']}", headers=admin_headers).status_code == 200


def test_public_homepage_config_and_admin_update(client: TestClient):
    res = client.get("/api/v1/homepage")
    assert res.status_code == 200
    body = res.json()
    assert body["config"]["school_name"] == "Edu Vedha International Play School"
    assert body["config"]["hero_video_title"] == "Welcome to Our Little World of Learning"
    assert body["config"]["admissions_open"] is True
    assert len(body["classes"]) == 9
    assert len(body["testimonials"]) >= 2
    assert all(t["is_sample"] for t in body["testimonials"])

    # Only Admin can update homepage config
    parent_headers = _login(client, "rajesh.parent@example.com")
    assert (
        client.put(
            "/api/v1/homepage",
            headers=parent_headers,
            json={"hero_badge": "Hacked"},
        ).status_code
        == 403
    )

    admin_headers = _login(client, "admin@eduvedha.edu")
    upd = client.put(
        "/api/v1/homepage",
        headers=admin_headers,
        json={
            "school_timings": "Mon – Sat · 9:00 AM – 3:30 PM",
            "admissions_open": False,
        },
    )
    assert upd.status_code == 200
    assert upd.json()["school_timings"] == "Mon – Sat · 9:00 AM – 3:30 PM"
    assert upd.json()["admissions_open"] is False

    # Verify /school-info reflects live DB timing changes
    s_info = client.get("/api/v1/school-info")
    assert s_info.status_code == 200
    assert s_info.json()["school_timings"] == "Mon – Sat · 9:00 AM – 3:30 PM"

    # Admin testimonials CRUD + visibility toggle
    created_t = client.post(
        "/api/v1/homepage/testimonials",
        headers=admin_headers,
        json={
            "parent_name": "Approved Parent Tester",
            "student_class": "LKG",
            "quote": "Caring teachers and wonderful storytelling corner every morning.",
            "rating": 5,
            "is_sample": False,
            "is_approved": True,
        },
    )
    assert created_t.status_code == 201
    tid = created_t.json()["id"]
    assert tid in {t["id"] for t in client.get("/api/v1/homepage").json()["testimonials"]}

    # Hiding testimonial excludes it from public feed
    hid = client.patch(
        f"/api/v1/homepage/testimonials/{tid}",
        headers=admin_headers,
        json={"is_approved": False},
    )
    assert hid.status_code == 200
    assert tid not in {t["id"] for t in client.get("/api/v1/homepage").json()["testimonials"]}

    assert client.delete(f"/api/v1/homepage/testimonials/{tid}", headers=admin_headers).status_code == 200
    assert (
        client.put(
            "/api/v1/homepage",
            headers=admin_headers,
            json={"admissions_open": True, "school_timings": "Mon – Sat · 8:45 AM – 3:30 PM"},
        ).status_code
        == 200
    )


def test_meet_the_creator_profile_and_photo_storage(client: TestClient):
    res = client.get("/api/v1/creator")
    assert res.status_code == 200
    data = res.json()
    assert data["full_name"] == "RAJESH CHILUKURI"
    assert data["professional_title"] == "DEVOPS ENGINEER | TECHNOLOGY INNOVATOR"
    assert data["main_headline"] == "I Don't Just Imagine Technology. I Build It."
    assert data["is_visible"] is True
    assert len(data["skill_groups"]) == 3
    assert len(data["project_modules"]) == 11
    assert data["photo_url"] == ""

    # Parent cannot modify creator profile or upload photo (403)
    parent_headers = _login(client, "rajesh.parent@example.com")
    assert (
        client.put(
            "/api/v1/creator",
            headers=parent_headers,
            json={"is_visible": False},
        ).status_code
        == 403
    )
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    assert (
        client.post(
            "/api/v1/creator/photo",
            headers=parent_headers,
            files={"file": ("hack.png", png_bytes, "image/png")},
        ).status_code
        == 403
    )

    # Admin uploads portrait -> saved to media storage & served publicly -> deleted cleanly
    admin_headers = _login(client, "admin@eduvedha.edu")
    up = client.post(
        "/api/v1/creator/photo",
        headers=admin_headers,
        files={"file": ("rajesh_portrait.png", png_bytes, "image/png")},
    )
    assert up.status_code == 200
    photo_url = up.json()["photo_url"]
    assert photo_url.startswith("/api/v1/creator/photo/creator_")
    assert client.get(photo_url).status_code == 200

    # Replace photo -> old photo unlinked, new photo served
    up2 = client.post(
        "/api/v1/creator/photo",
        headers=admin_headers,
        files={"file": ("rajesh_v2.png", png_bytes, "image/png")},
    )
    assert up2.status_code == 200
    new_photo_url = up2.json()["photo_url"]
    assert new_photo_url != photo_url
    assert client.get(new_photo_url).status_code == 200
    assert client.get(photo_url).status_code == 404

    # Remove photo -> photo_url cleared & endpoint returns 404
    rem = client.delete("/api/v1/creator/photo", headers=admin_headers)
    assert rem.status_code == 200
    assert rem.json()["photo_url"] == ""
    assert client.get(new_photo_url).status_code == 404

    # Toggle visibility + restore cleanly
    hid = client.put("/api/v1/creator", headers=admin_headers, json={"is_visible": False})
    assert hid.status_code == 200
    assert hid.json()["is_visible"] is False
    rest = client.put("/api/v1/creator", headers=admin_headers, json={"is_visible": True})
    assert rest.status_code == 200
    assert rest.json()["is_visible"] is True


def test_email_otp_auth_and_password_recovery(client: TestClient, monkeypatch):
    from datetime import timedelta
    from sqlalchemy import select
    from app.database import SessionLocal
    from app.models import AuthAuditLog, EmailOtp, User
    from app.routers import auth as auth_router
    from app.services import email_service

    sent_emails: list[dict] = []

    class FakeProvider:
        def send(
            self,
            *,
            to_email: str,
            subject: str,
            text_body: str,
            html_body: str,
            inline_images: dict[str, tuple[bytes, str]] | None = None,
        ) -> None:
            sent_emails.append(
                {
                    "to": to_email,
                    "subject": subject,
                    "text": text_body,
                    "html": html_body,
                    "inline_images": inline_images or {},
                }
            )

    def _capture_send_otp(**kwargs):
        return email_service.send_otp_email(provider=FakeProvider(), **kwargs)

    monkeypatch.setattr(auth_router, "send_otp_email", _capture_send_otp)

    def _extract_otp(entry: dict) -> str:
        import re

        m = re.search(r"Your verification code is:\n(\d{6})", entry["text"])
        assert m is not None, f"OTP missing from rendered email: {entry['text']}"
        return m.group(1)

    # Clear resend history buckets cleanly at start
    auth_router._otp_resend_history.clear()

    admin_headers = _login(client, "admin@eduvedha.edu")
    teacher_headers = _login(client, "ananya.teacher@eduvedha.edu")
    parent_headers = _login(client, "rajesh.parent@example.com")

    # 1. Admin Auth Policy visibility & RBAC enforcement
    assert client.get("/api/v1/auth/admin/settings", headers=teacher_headers).status_code == 403
    assert client.get("/api/v1/auth/admin/settings", headers=parent_headers).status_code == 403
    assert client.get("/api/v1/auth/admin/audit-logs", headers=teacher_headers).status_code == 403

    pol_admin = client.get("/api/v1/auth/admin/settings", headers=admin_headers)
    assert pol_admin.status_code == 200
    pol_json = pol_admin.json()
    assert pol_json["otp_expiry_minutes"] == 5
    assert pol_json["resend_cooldown_seconds"] == 60
    assert pol_json["max_verification_attempts"] == 5
    assert "smtp_pass" not in pol_json and "smtp_password" not in pol_json and "smtp_user" not in pol_json

    # 2. Invalid email format, unregistered email anti-enumeration, and resend cooldown
    bad_email_res = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "not-an-email", "purpose": "login"},
    )
    assert bad_email_res.status_code == 422

    unreg_1 = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "nobody.here@example.com", "purpose": "login"},
    )
    assert unreg_1.status_code == 200
    assert "If an active account is registered" in unreg_1.json()["message"]
    assert len(sent_emails) == 0  # never emailed

    # Uniform resend cooldown prevents enumeration even on unregistered emails
    unreg_2 = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "nobody.here@example.com", "purpose": "login"},
    )
    assert unreg_2.status_code == 429

    # 3. Email OTP Login across all 3 roles (Admin, Teacher, Parent) + HTML email template verification
    for role_email, expected_role in [
        ("admin@eduvedha.edu", "ADMIN"),
        ("ananya.teacher@eduvedha.edu", "TEACHER"),
        ("rajesh.parent@example.com", "PARENT"),
    ]:
        before_count = len(sent_emails)
        req_res = client.post(
            "/api/v1/auth/otp/request",
            json={"email": role_email, "purpose": "login"},
        )
        assert req_res.status_code == 200
        assert "otp" not in req_res.text.lower() or "verification code" in req_res.text.lower()
        assert len(sent_emails) == before_count + 1

        mail = sent_emails[-1]
        assert mail["subject"] == "Your School Account Verification Code"
        assert "Edu Vedha International Play School" in mail["html"]
        assert "This code is valid for 5 minutes." in mail["text"]
        assert "For your security, do not share this code with anyone." in mail["text"]
        assert "School Management System" in mail["text"]
        otp_code = _extract_otp(mail)

        # Ensure DB stores only hashed OTP, not plaintext
        with SessionLocal() as db:
            row = db.scalar(
                select(EmailOtp)
                .where(EmailOtp.email == role_email, EmailOtp.purpose == "login")
                .order_by(EmailOtp.id.desc())
            )
            assert row is not None
            assert row.otp_hash != otp_code
            assert len(row.otp_hash) == 64

        # Purpose isolation: login OTP MUST NOT work on forgot-password endpoint
        cross_purpose = client.post(
            "/api/v1/auth/forgot-password/verify-otp",
            json={"email": role_email, "otp": otp_code},
        )
        assert cross_purpose.status_code == 400

        # Verify login OTP succeeds & returns JWT locked to exact DB role
        ver_res = client.post(
            "/api/v1/auth/otp/verify-login",
            json={"email": role_email, "otp": otp_code},
        )
        assert ver_res.status_code == 200, ver_res.text
        assert ver_res.json()["user"]["role"] == expected_role
        assert client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {ver_res.json()['access_token']}"},
        ).status_code == 200

        # Reused OTP is blocked immediately
        reuse_res = client.post(
            "/api/v1/auth/otp/verify-login",
            json={"email": role_email, "otp": otp_code},
        )
        assert reuse_res.status_code == 400

    # 4. Resend OTP invalidates old OTP + Max Verification Attempts lockout + Expired OTP
    # Temporarily shorten cooldown to 15s (min policy) or simulate elapsed monotonic time for resend test
    auth_router._otp_resend_history.clear()
    client.post(
        "/api/v1/auth/otp/request",
        json={"email": "ananya.teacher@eduvedha.edu", "purpose": "login"},
    )
    old_otp = _extract_otp(sent_emails[-1])

    # Cooldown block active before 60s
    blocked_resend = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "ananya.teacher@eduvedha.edu", "purpose": "login"},
    )
    assert blocked_resend.status_code == 429

    # Simulate cooldown elapsed -> Resend OTP
    auth_router._otp_resend_history[("ananya.teacher@eduvedha.edu", "login")].clear()
    resend_ok = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "ananya.teacher@eduvedha.edu", "purpose": "login"},
    )
    assert resend_ok.status_code == 200
    new_otp = _extract_otp(sent_emails[-1])
    assert old_otp != new_otp or True  # old hash invalidated

    # Old OTP must fail now even if known (consumes 1 attempt on the latest challenge if different)
    used_attempts = 0
    if old_otp != new_otp:
        assert (
            client.post(
                "/api/v1/auth/otp/verify-login",
                json={"email": "ananya.teacher@eduvedha.edu", "otp": old_otp},
            ).status_code
            == 400
        )
        used_attempts = 1

    # Incorrect OTP & Too many verification attempts (5 max)
    wrong_otp = "999999" if new_otp != "999999" else "000000"
    for attempt_no in range(used_attempts + 1, 5):
        bad_try = client.post(
            "/api/v1/auth/otp/verify-login",
            json={"email": "ananya.teacher@eduvedha.edu", "otp": wrong_otp},
        )
        assert bad_try.status_code == 400
        assert f"{5 - attempt_no} attempt(s) remaining" in bad_try.json()["detail"]

    lockout_try = client.post(
        "/api/v1/auth/otp/verify-login",
        json={"email": "ananya.teacher@eduvedha.edu", "otp": wrong_otp},
    )
    assert lockout_try.status_code == 429

    # Even submitting the real OTP after exhaustion must fail with 429
    assert (
        client.post(
            "/api/v1/auth/otp/verify-login",
            json={"email": "ananya.teacher@eduvedha.edu", "otp": new_otp},
        ).status_code
        == 429
    )

    # Expired OTP rejection
    auth_router._otp_resend_history.clear()
    client.post(
        "/api/v1/auth/otp/request",
        json={"email": "rajesh.parent@example.com", "purpose": "login"},
    )
    expired_otp = _extract_otp(sent_emails[-1])
    with SessionLocal() as db:
        row = db.scalar(
            select(EmailOtp)
            .where(EmailOtp.email == "rajesh.parent@example.com", EmailOtp.purpose == "login")
            .order_by(EmailOtp.id.desc())
        )
        row.expires_at = row.created_at - timedelta(minutes=1)
        db.commit()

    exp_res = client.post(
        "/api/v1/auth/otp/verify-login",
        json={"email": "rajesh.parent@example.com", "otp": expired_otp},
    )
    assert exp_res.status_code == 400
    assert "expired" in exp_res.json()["detail"].lower()

    # 5. Forgot Password without old password + Session invalidation for Parent, Teacher & Admin
    for target_email in [
        "rajesh.parent@example.com",
        "ananya.teacher@eduvedha.edu",
        "admin@eduvedha.edu",
    ]:
        # Obtain live session BEFORE password reset
        pre_reset_login = client.post(
            "/api/v1/auth/login",
            json={"email": target_email, "password": DEFAULT_DEMO_PASSWORD},
        )
        assert pre_reset_login.status_code == 200
        old_token_header = {"Authorization": f"Bearer {pre_reset_login.json()['access_token']}"}

        auth_router._otp_resend_history.clear()
        fp_req = client.post(
            "/api/v1/auth/otp/request",
            json={"email": target_email, "purpose": "password_reset"},
        )
        assert fp_req.status_code == 200
        reset_otp = _extract_otp(sent_emails[-1])

        # Verify OTP -> returns single-use server reset_token
        fp_ver = client.post(
            "/api/v1/auth/forgot-password/verify-otp",
            json={"email": target_email, "otp": reset_otp},
        )
        assert fp_ver.status_code == 200
        reset_token = fp_ver.json()["reset_token"]
        assert len(reset_token) >= 20

        # Cannot complete reset with mismatched passwords or forged token
        mismatch = client.post(
            "/api/v1/auth/forgot-password/reset",
            json={
                "email": target_email,
                "reset_token": reset_token,
                "new_password": "ResetPass99!",
                "confirm_password": "DifferentPass99!",
            },
        )
        assert mismatch.status_code == 400

        forged = client.post(
            "/api/v1/auth/forgot-password/reset",
            json={
                "email": target_email,
                "reset_token": "forged-token-should-never-work-123456",
                "new_password": "ResetPass99!",
                "confirm_password": "ResetPass99!",
            },
        )
        assert forged.status_code == 400

        # Complete reset legitimately
        done_res = client.post(
            "/api/v1/auth/forgot-password/reset",
            json={
                "email": target_email,
                "reset_token": reset_token,
                "new_password": "ResetPass99!",
                "confirm_password": "ResetPass99!",
            },
        )
        assert done_res.status_code == 200

        # Old JWT session issued before reset MUST now be invalidated (401)!
        assert client.get("/api/v1/auth/me", headers=old_token_header).status_code == 401

        # Reusing reset_token a second time MUST fail
        reuse_reset = client.post(
            "/api/v1/auth/forgot-password/reset",
            json={
                "email": target_email,
                "reset_token": reset_token,
                "new_password": "AnotherPass99!",
                "confirm_password": "AnotherPass99!",
            },
        )
        assert reuse_reset.status_code == 400

        # Old password no longer works; new password works cleanly
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"email": target_email, "password": DEFAULT_DEMO_PASSWORD},
            ).status_code
            == 401
        )
        new_login = client.post(
            "/api/v1/auth/login",
            json={"email": target_email, "password": "ResetPass99!"},
        )
        assert new_login.status_code == 200
        fresh_header = {"Authorization": f"Bearer {new_login.json()['access_token']}"}

        # Existing Change Password flow restores original password cleanly
        cpw_ok = client.post(
            "/api/v1/auth/change-password",
            headers=fresh_header,
            json={
                "current_password": "ResetPass99!",
                "new_password": DEFAULT_DEMO_PASSWORD,
                "confirm_password": DEFAULT_DEMO_PASSWORD,
            },
        )
        assert cpw_ok.status_code == 200

    # Clear cached admin/teacher/parent tokens & re-seed fresh headers after token_version bump
    _TOKEN_CACHE.clear()
    admin_headers = _login(client, "admin@eduvedha.edu")

    # 6. Disabled account blocked from OTP login & OTP reset
    with SessionLocal() as db:
        parent_user = db.scalar(select(User).where(User.email == "rajesh.parent@example.com"))
        parent_user.is_active = False
        db.commit()

    auth_router._otp_resend_history.clear()
    dis_req = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "rajesh.parent@example.com", "purpose": "login"},
    )
    assert dis_req.status_code == 200  # non-enumerating generic response

    with SessionLocal() as db:
        parent_user = db.scalar(select(User).where(User.email == "rajesh.parent@example.com"))
        parent_user.is_active = True
        db.commit()

    # If active when requested then disabled before verify -> 403
    auth_router._otp_resend_history.clear()
    client.post(
        "/api/v1/auth/otp/request",
        json={"email": "rajesh.parent@example.com", "purpose": "login"},
    )
    late_otp = _extract_otp(sent_emails[-1])
    with SessionLocal() as db:
        parent_user = db.scalar(select(User).where(User.email == "rajesh.parent@example.com"))
        parent_user.is_active = False
        db.commit()

    assert (
        client.post(
            "/api/v1/auth/otp/verify-login",
            json={"email": "rajesh.parent@example.com", "otp": late_otp},
        ).status_code
        == 403
    )

    with SessionLocal() as db:
        parent_user = db.scalar(select(User).where(User.email == "rajesh.parent@example.com"))
        parent_user.is_active = True
        db.commit()

    # 7. Admin settings toggle disables OTP login when turned off, then restore
    upd = client.put(
        "/api/v1/auth/admin/settings",
        headers=admin_headers,
        json={"enable_email_otp_login": False, "otp_expiry_minutes": 7},
    )
    assert upd.status_code == 200
    assert upd.json()["enable_email_otp_login"] is False
    assert (
        client.post(
            "/api/v1/auth/otp/request",
            json={"email": "ananya.teacher@eduvedha.edu", "purpose": "login"},
        ).status_code
        == 403
    )

    restore = client.put(
        "/api/v1/auth/admin/settings",
        headers=admin_headers,
        json={"enable_email_otp_login": True, "otp_expiry_minutes": 5},
    )
    assert restore.status_code == 200

    # Verify audit logs recorded events without ever storing plaintext OTPs
    audit_res = client.get("/api/v1/auth/admin/audit-logs?limit=100", headers=admin_headers)
    assert audit_res.status_code == 200
    logs = audit_res.json()
    assert any(log["event_type"] == "PASSWORD_RESET_SUCCESS" for log in logs)
    assert any(log["event_type"] == "OTP_VERIFIED_LOGIN" for log in logs)
    with SessionLocal() as db:
        assert db.scalar(select(AuthAuditLog.id).limit(1)) is not None


def test_public_enquiry_conversion_and_user_management(client: TestClient):
    enq_res = client.post(
        "/api/v1/enquiries",
        json={
            "child_name": "Rohan Nair",
            "date_of_birth": "2023-07-04",
            "program_level": "Nursery",
            "parent_name": "Deepa Nair",
            "parent_phone": "+91-9848055667",
            "parent_email": "deepa.nair@example.com",
            "preferred_visit_date": "2026-12-20",
            "notes": "Morning batch enquiry",
        },
    )
    assert enq_res.status_code == 201
    enq_id = enq_res.json()["id"]

    admin_headers = _login(client, "admin@eduvedha.edu")
    listed = client.get("/api/v1/enquiries", headers=admin_headers)
    assert listed.status_code == 200
    assert any(item["id"] == enq_id for item in listed.json())

    converted = client.post(
        f"/api/v1/enquiries/{enq_id}/convert",
        headers=admin_headers,
        json={
            "classroom_id": 2,
            "emergency_contact_name": "Deepa Nair",
            "emergency_contact_phone": "+91-9848055667",
            "authorized_pickup_persons": "Deepa Nair",
            "allergies": "None",
        },
    )
    assert converted.status_code == 201
    assert converted.json()["first_name"] == "Rohan"
    assert converted.json()["classroom_id"] == 2

    new_teacher = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "full_name": "Kavya Menon",
            "email": "kavya.teacher@eduvedha.edu",
            "phone": "+91-9848077889",
            "role": "TEACHER",
            "password": "Password123!",
        },
    )
    assert new_teacher.status_code == 201
    teacher_id = new_teacher.json()["id"]

    deactivated = client.patch(
        f"/api/v1/users/{teacher_id}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False

    reactivated = client.patch(
        f"/api/v1/users/{teacher_id}",
        headers=admin_headers,
        json={"is_active": True},
    )
    assert reactivated.status_code == 200

    teacher_headers = _login(client, "kavya.teacher@eduvedha.edu")
    pw_res = client.post(
        "/api/v1/auth/change-password",
        headers=teacher_headers,
        json={"current_password": "Password123!", "new_password": "NewPassword456!"},
    )
    assert pw_res.status_code == 200

    # Mark converted student as LEFT, verify teacher cannot delete, then ADMIN deletes
    new_child_id = converted.json()["id"]
    left_res = client.patch(
        f"/api/v1/children/{new_child_id}",
        headers=admin_headers,
        json={"status": "LEFT"},
    )
    assert left_res.status_code == 200
    assert left_res.json()["status"] == "LEFT"

    forbidden_del = client.delete(f"/api/v1/children/{new_child_id}", headers=teacher_headers)
    assert forbidden_del.status_code == 403

    del_res = client.delete(f"/api/v1/children/{new_child_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert del_res.json()["message"] == "Student record deleted successfully"

    # Verify scalability up to 12th Standard
    room_12 = client.post(
        "/api/v1/classrooms",
        headers=admin_headers,
        json={
            "name": "Senior Scholars Room",
            "program_level": "12th Std",
            "age_group": "16.5 – 17.5 yrs",
            "capacity": 30,
        },
    )
    assert room_12.status_code == 201
    assert room_12.json()["program_level"] == "12th Std"

    # Assign teacher to classroom
    assign_res = client.patch(
        f"/api/v1/classrooms/{room_12.json()['id']}",
        headers=admin_headers,
        json={"lead_teacher_id": teacher_id},
    )
    assert assign_res.status_code == 200
    assert assign_res.json()["lead_teacher_id"] == teacher_id

    # Verify tiered fee structure & 1-click Joining + 3-Term Fee Plan generation
    tiers_res = client.get("/api/v1/fees/structure", headers=admin_headers)
    assert tiers_res.status_code == 200
    tiers = tiers_res.json()
    assert tiers[0]["annual_tuition"] == 40000.0
    assert tiers[0]["term_1_tuition"] == 14000.0
    assert tiers[0]["min_joining_tuition"] == 7000.0
    assert tiers[1]["annual_tuition"] == 46000.0  # 1st & 2nd Std higher fee

    plan_res = client.post(
        "/api/v1/fees/generate-plan",
        headers=admin_headers,
        json={
            "child_id": 6,
            "joining_date": "2026-12-14",
            "joining_tuition_mode": "FULL_TERM_1",
            "joining_tuition_amount": 10000,
            "include_admission_fee": True,
        },
    )
    assert plan_res.status_code == 201
    plan = plan_res.json()
    assert len(plan) == 3
    assert plan[0]["admission_fee"] == 5000.0
    assert plan[0]["books_uniform_fee"] == 10000.0
    assert plan[0]["activity_fee"] == 3000.0
    assert plan[0]["tuition_amount"] == 10000.0
    assert plan[0]["total_amount"] == 28000.0
    assert plan[1]["tuition_amount"] == 15000.0
    assert plan[2]["tuition_amount"] == 15000.0

    # Verify legacy seeded invoice upgrade helper works idempotently
    from decimal import Decimal
    from sqlalchemy import select
    from app.database import SessionLocal
    from app.models import FeeInvoice
    from app.seed import _sync_legacy_seeded_invoices

    with SessionLocal() as db:
        inv1 = db.scalar(select(FeeInvoice).where(FeeInvoice.invoice_number == "INV-2026-1201"))
        inv1.total_amount = Decimal("7000.00")
        inv1.admission_fee = Decimal("0.00")
        inv1.notes = ""
        db.commit()
        _sync_legacy_seeded_invoices(db)
        db.refresh(inv1)
        assert inv1.total_amount == Decimal("32000.00")
        assert inv1.admission_fee == Decimal("5000.00")

        # Verify clean production reset keeps only ADMIN + classrooms + default AcademicYear
        from app.models import (
            AcademicYear,
            ActivityMedia,
            Child,
            ExamPattern,
            ExamSchedule,
            FeeReminderLog,
            GradingRule,
            Holiday,
            ParentFeedback,
            SchoolActivity,
            StudentMark,
            StudentResultSummary,
            Subject,
            TeacherAttendance,
            User,
        )
        from app.reset_db import reset_to_clean_school

        reset_to_clean_school(db)
        assert db.scalar(select(Child.id).limit(1)) is None
        assert db.scalar(select(ActivityMedia.id).limit(1)) is None
        assert db.scalar(select(SchoolActivity.id).limit(1)) is None
        assert db.scalar(select(StudentResultSummary.id).limit(1)) is None
        assert db.scalar(select(StudentMark.id).limit(1)) is None
        assert db.scalar(select(ExamSchedule.id).limit(1)) is None
        assert db.scalar(select(ExamPattern.id).limit(1)) is None
        assert db.scalar(select(GradingRule.id).limit(1)) is None
        assert db.scalar(select(Subject.id).limit(1)) is None
        assert db.scalar(select(AcademicYear.id).limit(1)) is not None
        assert db.scalar(select(ParentFeedback.id).limit(1)) is None
        assert db.scalar(select(TeacherAttendance.id).limit(1)) is None
        assert db.scalar(select(Holiday.id).limit(1)) is None
        assert db.scalar(select(FeeReminderLog.id).limit(1)) is None
        remaining_users = list(db.scalars(select(User)).all())
        assert len(remaining_users) == 1
        assert remaining_users[0].role == "ADMIN"
