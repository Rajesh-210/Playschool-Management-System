# 05 — Database Documentation

The backend uses **PostgreSQL 16** in Docker (`psycopg` v3 driver) and SQLite during fast unit/integration testing, managed via **SQLAlchemy 2.0 ORM** ([backend/app/models.py](../backend/app/models.py)) and **15 Alembic migrations** (`0001_initial_schema` through `0015_email_otp_auth`).

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    users ||--o{ classrooms : "leads (lead_teacher_id)"
    users ||--o{ children : "parent_id"
    classrooms ||--o{ children : "classroom_id"
    children ||--o{ attendance : "daily logs"
    children ||--o{ daily_logs : "diary entries"
    children ||--o{ fee_invoices : "INR billing"
    children ||--o{ leave_requests : "student leaves"
    children ||--o{ parent_feedback : "concerns"
    fee_invoices ||--o{ fee_reminder_logs : "due reminders"
    academic_years ||--o{ subjects : "year config"
    academic_years ||--o{ exam_patterns : "exam types"
    academic_years ||--o{ grading_rules : "grade bands"
    exam_patterns ||--o{ exam_schedules : "timetable slots"
    exam_patterns ||--o{ student_marks : "assessments"
    exam_patterns ||--o{ student_result_summaries : "published results"
    school_activities ||--o{ activity_media : "photos & videos"
    users ||--o{ email_otps : "OTP & reset tokens"
    users ||--o{ auth_audit_logs : "security events"
```

---

## 2. Complete Table Catalog (24 Tables)

### A. Identity, Auth & Security Tables

| Table Name | Migration Added | Key Columns | Constraints & Notes |
| :--- | :--- | :--- | :--- |
| `users` | `0001`, updated `0015` | `id`, `full_name`, `email` (unique indexed), `phone`, `role` (`ADMIN`/`TEACHER`/`PARENT`), `password_hash`, `is_active`, `token_version`, `created_at` | `token_version` increments on Email OTP password reset to invalidate existing JWTs. |
| `email_otps` | `0015` | `id`, `user_id` FK, `email`, `otp_hash`, `purpose` (`login`/`password_reset`), `expires_at`, `attempts`, `max_attempts`, `verified_at`, `invalidated_at`, `reset_token_hash`, `reset_token_expires_at`, `reset_token_used_at`, `request_ip`, `created_at` | Stores HMAC-SHA256 digests only; never stores plaintext OTPs or tokens. |
| `auth_settings` | `0015` | `id` (singleton=1), `enable_email_otp_login`, `enable_otp_password_reset`, `otp_expiry_minutes`, `resend_cooldown_seconds`, `max_verification_attempts`, `max_resend_requests_per_window`, `resend_window_minutes`, `updated_by` FK, `updated_at` | Admin-editable OTP policy; contains zero SMTP secrets. |
| `auth_audit_logs` | `0015` | `id`, `user_id` FK, `email`, `event_type`, `purpose`, `success`, `ip_address`, `detail`, `created_at` | Security audit log for login, OTP request/verify, reset, and policy updates. |

### B. Campus, Students, Staff & Operations Tables

| Table Name | Migration Added | Key Columns | Constraints & Notes |
| :--- | :--- | :--- | :--- |
| `classrooms` | `0001` | `id`, `name` (unique), `program_level`, `age_group`, `capacity`, `lead_teacher_id` FK | 9 default classrooms (Playgroup–5th Std); extensible to 12th Std. |
| `children` | `0001` | `id`, `first_name`, `last_name`, `date_of_birth`, `gender`, `blood_group`, `allergies`, `medical_notes`, `emergency_contact_name`, `emergency_contact_phone`, `authorized_pickup_persons`, `parent_id` FK, `classroom_id` FK, `status` (`ACTIVE`/`LEFT`), `enrolled_on` | Cascades delete to `attendance`, `daily_logs`, `fee_invoices`, `leave_requests`, `parent_feedback`. |
| `attendance` | `0001` | `id`, `child_id` FK, `attendance_date`, `status` (`PRESENT`/`ABSENT`/`LATE`), `check_in_time`, `check_out_time`, `dropped_by`, `picked_up_by`, `marked_by` FK | `UniqueConstraint(child_id, attendance_date)`. |
| `daily_logs` | `0001` | `id`, `child_id` FK, `log_date`, `mood`, `meal_status`, `meal_notes`, `nap_duration`, `potty_status`, `activities_summary`, `teacher_notes`, `logged_by` FK | Daily storybook log per child. |
| `fee_invoices` | `0001`, `0002`, `0003` | `id`, `invoice_number` (unique), `child_id` FK, `invoice_type`, `billing_month` (120 chars), `admission_fee`, `books_uniform_fee`, `activity_fee`, `tuition_amount`, `meal_transport_amount`, `total_amount` (`Numeric(10,2)`), `due_date`, `status` (`PAID`/`PENDING`/`OVERDUE`), `paid_date`, `payment_method`, `notes` | Itemized INR billing for Joining Day Package & Term 2/Term 3 plans. |
| `fee_reminder_logs` | `0004` | `id`, `invoice_id` FK, `child_id` FK, `parent_id` FK, `reminder_date`, `due_date`, `message`, `channel`, `sent_at` | `UniqueConstraint(invoice_id, reminder_date)` prevents duplicate daily alerts. |
| `announcements` | `0001` | `id`, `title`, `message`, `target_audience`, `classroom_id` FK, `created_by` FK, `created_at` | Campus-wide (`classroom_id=NULL`) or batch-specific notices. |
| `leave_requests` | `0001`, `0005` | `id`, `child_id` FK (nullable), `user_id` FK, `requester_role`, `start_date`, `end_date`, `reason`, `status` (`PENDING`/`APPROVED`/`REJECTED`), `reviewed_by` FK, `created_at` | Supports both teacher leaves (`child_id=NULL`) and student leaves. |
| `admission_enquiries` | `0001` | `id`, `child_name`, `date_of_birth`, `program_level`, `parent_name`, `parent_phone`, `parent_email`, `preferred_visit_date`, `notes`, `status`, `created_at` | Public leads converted to `Child` + `User(PARENT)` by Admin. |
| `parent_feedback` | `0004`, `0006` | `id`, `child_id` FK, `parent_id` FK, `teacher_id` FK, `category`, `subject`, `message`, `status` (`OPEN`/`IN_REVIEW`/`RESOLVED`), `staff_response`, `responded_by` FK, `created_at`, `updated_at` | Concern routing to a specific teacher & Admin oversight. |
| `teacher_attendance` | `0004` | `id`, `teacher_id` FK, `attendance_date`, `status`, `check_in_time`, `check_out_time`, `remarks`, `marked_by` FK | `UniqueConstraint(teacher_id, attendance_date)`. |
| `holidays` | `0004` | `id`, `title`, `holiday_date`, `end_date`, `category`, `description`, `created_by` FK, `created_at` | Academic calendar & holiday events. |

### C. Academics, Exams & Scorecards Tables

| Table Name | Migration Added | Key Columns | Constraints & Notes |
| :--- | :--- | :--- | :--- |
| `academic_years` | `0007` | `id`, `name` (unique, e.g., `2026-27`), `start_date`, `end_date`, `is_current`, `is_active`, `created_at` | Separates historical academic data cleanly. |
| `subjects` | `0007` | `id`, `academic_year_id` FK, `classroom_id` FK, `teacher_id` FK, `name`, `code`, `assessment_type` (`MARKS`/`GRADE_SKILL`), `max_marks`, `passing_marks`, `is_active`, `created_at` | `UniqueConstraint(academic_year_id, classroom_id, name)`. |
| `exam_patterns` | `0008` | `id`, `academic_year_id` FK, `classroom_id` FK, `name`, `assessment_type`, `default_max_marks`, `default_passing_marks`, `weightage_percent`, `start_date`, `end_date`, `skill_categories_json`, `is_active`, `is_timetable_published`, `timetable_published_at`, `is_result_published`, `result_published_at`, `created_at` | `UniqueConstraint(academic_year_id, classroom_id, name)`. |
| `grading_rules` | `0008` | `id`, `academic_year_id` FK, `applies_to` (`PRIMARY`/`KINDERGARTEN`), `grade_label`, `min_percentage`, `max_percentage`, `remarks_hint`, `is_passing`, `sort_order`, `created_at` | `UniqueConstraint(academic_year_id, applies_to, grade_label)`. |
| `exam_schedules` | `0008` | `id`, `academic_year_id` FK, `exam_pattern_id` FK, `classroom_id` FK, `subject_id` FK, `teacher_id` FK, `exam_date`, `start_time`, `end_time`, `max_marks`, `passing_marks`, `room_note`, `created_at` | `UniqueConstraint(exam_pattern_id, subject_id)`. |
| `student_marks` | `0009` | `id`, `academic_year_id` FK, `exam_pattern_id` FK, `classroom_id` FK, `subject_id` FK, `child_id` FK, `assessment_type`, `attendance_status` (`PRESENT`/`AB`/`NA`), `marks_obtained` (`Numeric(6,2)`), `max_marks`, `passing_marks`, `skill_grade`, `skill_ratings_json`, `computed_grade`, `teacher_remarks`, `status` (`DRAFT`/`SUBMITTED`/`APPROVED`/`REJECTED`/`PUBLISHED`), `review_note`, `entered_by` FK, `updated_by` FK, `reviewed_by` FK, `submitted_at`, `reviewed_at`, `created_at`, `updated_at` | `UniqueConstraint(academic_year_id, exam_pattern_id, subject_id, child_id)`. |
| `student_result_summaries` | `0010` | `id`, `academic_year_id` FK, `exam_pattern_id` FK, `classroom_id` FK, `child_id` FK, `class_teacher_remarks`, `principal_remarks`, `is_published`, `published_at`, `published_by` FK, `updated_by` FK, `updated_at` | `UniqueConstraint(academic_year_id, exam_pattern_id, child_id)`. |

### D. Media, Public Website & CMS Tables

| Table Name | Migration Added | Key Columns | Constraints & Notes |
| :--- | :--- | :--- | :--- |
| `school_activities` | `0011`, `0012` | `id`, `title`, `category`, `description`, `activity_date`, `classroom_id` FK, `visibility` (`ADMIN_ONLY`/`PARENTS`/`PUBLIC_PROMO`), `approval_status` (`PENDING`/`APPROVED`/`REJECTED`), `is_featured`, `is_published`, `is_sample_content`, `created_by` FK, `approved_by` FK, `created_at`, `updated_at` | Separates real parent gallery from public promo campaigns. |
| `activity_media` | `0011`, `0012` | `id`, `activity_id` FK, `media_type` (`PHOTO`/`VIDEO`/`PROMO_POST`), `file_name`, `stored_filename`, `mime_type`, `file_size_bytes`, `caption`, `media_url`, `thumbnail_url`, `promo_template`, `aspect_ratio`, `duration_seconds`, `approval_status`, `is_featured`, `is_published`, `is_sample_content`, `uploaded_by` FK, `approved_by` FK, `created_at` | Binary files reside on disk in `MEDIA_DIR` (`media_uploads` volume). |
| `school_homepage_config` | `0013` | `id` (singleton=1), `school_name`, `short_name`, `tagline`, `logo_url`, `hero_badge`, `hero_subtitle`, `hero_video_title`, `hero_video_subtitle`, `about_heading`, `about_intro`, `about_vision`, `about_mission`, `about_philosophy`, `learning_environment_summary`, `admissions_open`, `admissions_announcement`, `address`, `contact_phones`, `contact_email`, `school_timings`, `map_embed_url`, `instagram_url`, `justdial_url`, `rating_text`, `updated_by` FK, `updated_at` | Live branding & public homepage text managed via Admin CMS. |
| `parent_testimonials` | `0013` | `id`, `parent_name`, `student_class`, `quote`, `rating`, `is_sample`, `is_approved`, `created_at` | Separates illustrative samples (`is_sample=True`) from real parent quotes. |
| `creator_profile` | `0014` | `id` (singleton=1), `is_visible`, `full_name`, `professional_title`, `main_headline`, `tagline`, `sub_tagline`, `signature_statement`, `introduction`, `photo_url`, `photo_stored_filename`, `skills_json`, `project_title`, `project_description`, `project_modules_json`, `contact_email`, `contact_phone`, `github_url`, `linkedin_url`, `updated_by` FK, `updated_at` | Manageable Meet the Creator showcase on `HomePage`. |

---

## 3. Migration Management (`backend/app/migrate.py`)

Migrations run **automatically** on every FastAPI startup before serving traffic:
1. Checks `alembic_version`. If legacy tables (`users`) already exist without `alembic_version`, it stamps `0001_initial_schema` cleanly instead of failing.
2. Runs `command.upgrade(alembic_cfg, "head")` up to `0015_email_otp_auth`.
3. Every migration is required to include a clean `downgrade()` function (`backend/alembic/versions/`).

Manual migration command (inside container or local `.venv`):
```bash
docker exec playschool-backend alembic current
docker exec playschool-backend alembic upgrade head
```

---

## Related Documentation
- [13-DATABASE-SCALING-STRATEGY.md](./13-DATABASE-SCALING-STRATEGY.md)
- [rebuild/DATABASE-REBUILD-PLAN.md](./rebuild/DATABASE-REBUILD-PLAN.md)
- [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)
