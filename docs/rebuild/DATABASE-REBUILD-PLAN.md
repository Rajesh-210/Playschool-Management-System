# Database Rebuild Plan

Complete step-by-step schema reconstruction order using Alembic migrations (`0001` through `0015`) matching [../../backend/app/models.py](../../backend/app/models.py). Always keep Alembic `revision` identifiers **<= 32 characters** so PostgreSQL's `alembic_version.version_num` (`VARCHAR(32)`) never overflows.

---

## Migration Dependency Chain

| Step / Revision | Tables & Columns Created | Unique / FK Constraints | Purpose |
| :--- | :--- | :--- | :--- |
| `0001_initial_schema` | `users`, `classrooms`, `children`, `attendance`, `daily_logs`, `fee_invoices`, `announcements`, `leave_requests`, `admission_enquiries` | `uq_child_attendance_date`, user FKs, classroom FK | Core campus identity, safety, attendance, billing & enquiries |
| `0002_itemized_fee_structure` | Columns on `fee_invoices` (`invoice_type`, `admission_fee`, `books_uniform_fee`, `activity_fee`) | Numeric `(10,2)` defaults | Joining Day package + 3-Term tuition breakdown |
| `0003_widen_billing_month` | Widens `fee_invoices.billing_month` to `String(120)` | — | Supports descriptive labels like `"Joining Day (1st Term + Adm + ...)"` |
| `0004_feedback_teacher_att_holidays` | `parent_feedback`, `teacher_attendance`, `holidays`, `fee_reminder_logs` | `uq_teacher_attendance_date`, `uq_fee_reminder_invoice_date` | Concerns, staff attendance, calendar & 3-day reminders |
| `0005_teacher_student_leaves` | Nullable `leave_requests.child_id`, adds `user_id`, `requester_role` | User FK | Enables Teacher leave requests alongside student leaves |
| `0006_feedback_teacher_id` | `parent_feedback.teacher_id` | User FK | Parent chooses concerned Teacher when filing a concern |
| `0007_academic_foundation` | `academic_years`, `subjects` | `uq_subject_year_class_name` | Multi-year subject & class-teacher assignment |
| `0008_exam_setup` | `exam_patterns`, `grading_rules`, `exam_schedules` | `uq_exam_pattern_year_class_name`, `uq_grading_rule_year_scope_label`, `uq_exam_schedule_pattern_subject` | KG skill vs Primary exam setup, grading bands, exam timetables |
| `0009_marks_management` | `student_marks` | `uq_student_mark_year_exam_sub_child` | Marks / skill entry, Draft/Submit/Approve/Reject audit trail |
| `0010_scorecards_publication` | `student_result_summaries` | `uq_result_summary_year_exam_child` | Class Teacher / Principal remarks & result publication lock |
| `0011_activities_gallery` | `school_activities`, `activity_media` | Activity FK + `uploaded_by` FK | Categorized photo/video gallery + approval & visibility control |
| `0012_promo_studio` | Columns on `school_activities` & `activity_media` (`promo_template`, `aspect_ratio`, `duration_seconds`, etc.) | — | 8-template vertical `9:16` / `16:9` promo workflow |
| `0013_homepage_cms` | `school_homepage_config`, `parent_testimonials` | Singleton `id=1` config | Editable school website, branding, contact, testimonials |
| `0014_creator_profile` | `creator_profile` | Singleton `id=1` config | Toggleable Meet the Creator portfolio & portrait storage |
| `0015_email_otp_auth` | Adds `users.token_version`; creates `email_otps`, `auth_settings`, `auth_audit_logs` | Indexed `email`, `purpose`, `event_type`, cascading `user_id` | Hashed Email OTP login/recovery, session revocation & audit log |

---

## Clean Startup Initialization Rules
1. `run_migrations()` executes `alembic upgrade head` automatically inside FastAPI's `lifespan` startup hook (`backend/app/migrate.py`).
2. When `SEED_ON_STARTUP=true` (development/CI): seeds sample demo campus data idempotently (`seed_database`).
3. When `SEED_ON_STARTUP=false` (production): `ensure_minimal_admin_and_classrooms` creates only 1 `ADMIN` account (`admin@eduvedha.edu`), the 9 standard classrooms (`Playgroup` through `5th Std`), and default `2026-27` Academic Year with zero student/parent clutter.
4. For rebuilding/wiping a populated test DB cleanly back to fresh client state: `python -m app.reset_db`.
