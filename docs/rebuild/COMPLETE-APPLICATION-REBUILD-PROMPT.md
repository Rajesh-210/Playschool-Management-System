# Complete Application Rebuild Prompt (Standalone Specification)

Copy and paste everything inside this document into an AI coding assistant when building this complete **Full-Stack School Management Application** from zero. Every architectural decision, database entity, API group, security rule, and deployment artifact reflects the verified production system.

---

```text
ROLE & OBJECTIVE
Build a complete, production-ready, full-stack School Management Application tailored for Preschools and K–5 Primary campuses (Playgroup, Nursery, LKG, UKG, and 1st–5th Standard, scalable through 12th Standard) with INR (₹) billing, unified role-based portals (ADMIN, TEACHER, PARENT), Email OTP authentication, a spatial-3D liquid-glass public school website, automated CI/CD, Docker Compose deployment, and observability.

ARCHITECTURAL WORKFLOW RULES (MANDATORY)
1. First plan the full system architecture, ERD, API contracts, and security boundaries before coding.
2. Implement cleanly phase-by-phase following the Implementation Roadmap; do NOT create placeholder/dummy buttons or unimplemented claims.
3. Enforce authorization, role checks, and parent child-ownership filtering in backend dependencies & SQL queries—never rely solely on UI hiding.
4. Preserve zero secrets in code or frontend bundles; load all DB, JWT, and SMTP configuration from environment variables with `.env.example` placeholders.

---

1. RECOMMENDED TECHNOLOGY STACK
- Backend: Python 3.12, FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2.x, Alembic, PyJWT (HS256), psycopg[binary] v3 (PostgreSQL 16 + SQLite dev/test fallback), prometheus-fastapi-instrumentator, ruff, pytest, httpx.
- Password & OTP Cryptography: stdlib PBKDF2-HMAC-SHA256 (120,000 iterations + 16-byte random salt) for passwords; CSPRNG (`secrets.randbelow`) 6-digit OTPs stored strictly as keyed HMAC-SHA256 digests (`email + purpose + otp`); single-use `secrets.token_urlsafe(32)` hashed reset tokens.
- Email Transport: Provider-agnostic `EmailProvider` abstraction with Gmail SMTP implementation (`smtplib`, STARTTLS port 587 & SSL port 465 via `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) and mobile-friendly HTML + plain-text templates pulling School Name & Logo dynamically from DB settings.
- Frontend: React 18, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, Three.js (Spatial 3D Hero & Digital Universe), Framer Motion, GSAP.
- Reverse Proxy & TLS: Nginx 1.27 Alpine (100 MB upload limit, gzip, security headers, `/api/` & `/health` proxy) + Caddy 2 Alpine (automated free Let's Encrypt HTTPS with custom domain or `<IP>.sslip.io`).
- Infrastructure & Monitoring: 3 core Docker services (`postgres`, `backend`, `frontend`) + `https` (`caddy`) & `monitoring` (`prometheus` + `grafana`) profiles, Jenkinsfile CI/CD + Trivy vulnerability scans, and bash `pg_dump` -> AWS S3 encrypted backup/restore scripts.

---

2. USER ROLES & PORTAL CAPABILITIES
- ADMIN (covers School Principal & Campus Administrator):
  Full school oversight: Campus Hub analytics (KPIs, fee mix chart, admissions funnel, classroom pods occupancy), Admissions pipeline & 1-click lead conversion (`Enquiry -> Parent + Child`), Classrooms & Teachers, Students & Safety (`ACTIVE`/`LEFT`/Delete), Staff & Parent user management (create, enable/disable, Email OTP Policy & Audit Logs), Teacher & Student Attendance, Parent Daily Diary oversight, Tiered 3-Term INR Fees + Receipts + Due Reminders, Academic Years/Subjects/Exam Patterns/Grading Rules/Exam Timetables/Marks Review/Result Publication & PDF Scorecards, Notices & Leave Approvals, Parent Concern monitoring, Holidays, Activities & Promotion Studio moderation, Homepage & Meet-the-Creator CMS.
- TEACHER:
  Classroom & teaching responsibilities: Student safety & medical profiles, Student Attendance check-in/out marking, Parent Daily Diary logging, Assigned Subjects & Published Exam Timetables, Marks / Kindergarten Skill Assessment entry (`DRAFT` -> `SUBMIT` for Admin review), Class Teacher Remarks on Scorecards, Upload classroom activity photos/videos, View/resolve assigned Parent Concerns, Submit Teacher Leave Requests, Read announcements & holidays. RESTRICTED (must receive 403 / hidden analytics): Fee Ledger, User directory creation/settings, Admissions financial funnel, school-wide enrollment/revenue totals.
- PARENT:
  Strictly scoped to own linked children (`Child.parent_id == current_user.id`): Child profile & safety, Attendance history, Parent Daily Diary logs, Published Exam Timetables, Published Subject Marks/Skill Scorecards (printable PDF + multi-child selector), Own child INR Fee Ledger, Term Dues/Reminders & printable PAID Receipts, Submit & track Leave Requests for own children, Submit Parent Concerns assigned to a chosen teacher, Approved "My Child's Activities" gallery, Read notices & holidays.

---

3. AUTHENTICATION, EMAIL OTP & RECOVERY SPECIFICATION
- Endpoints under `/api/v1/auth`:
  - `POST /login`: Password login (checks active user + PBKDF2 hash; returns JWT containing `sub`, `role`, `email`, `tv=token_version`). Never accept a client-chosen role override.
  - `GET /policy`: Non-sensitive OTP toggle flags & timer limits for the Login UI.
  - `POST /otp/request`: Accepts `{email, purpose: "login" | "password_reset"}`. Validates email regex; checks IP sliding rate limit & per-`(email, purpose)` uniform cooldown (60s default) + max resends per window (5 per 15 min) equally for registered and unregistered emails to prevent user enumeration. For registered active users: invalidates prior active OTPs for that purpose, stores hashed 6-digit OTP (`5 min` TTL, max `5` attempts), emails branded HTML template with subject `"Your School Account Verification Code"`. Always returns generic `200 OK` without exposing OTP.
  - `POST /otp/verify-login`: Verifies `purpose="login"` OTP, enforces `<=5` attempts (`429` lockout), expiry, single-use invalidation, and `user.is_active`, then issues role-bound JWT.
  - `POST /forgot-password/verify-otp`: Verifies `purpose="password_reset"` OTP, marks OTP consumed, stores SHA-256 hash of single-use `reset_token` (10 min expiry), returns `reset_token`.
  - `POST /forgot-password/reset`: Requires `{email, reset_token, new_password, confirm_password}`. Validates password complexity (>=8 chars, letter, digit, special char) & match, checks single-use token, updates `password_hash`, increments `user.token_version += 1` (invalidating all prior JWTs immediately with 401), marks token consumed, audits event.
  - `POST /change-password`: Authenticated user verifies old password, validates new & optional confirm password, updates password. Frontend modal includes *"Forgot your old password? Reset using Email OTP"* shortcut.
  - `GET/PUT /admin/settings` & `GET /admin/audit-logs`: ADMIN only, never exposes SMTP secrets.

---

4. COMPLETE DATABASE SCHEMA (24 TABLES) & MIGRATIONS
1. `users`: id, full_name, email (unique), phone, role (`ADMIN|TEACHER|PARENT`), password_hash, is_active, token_version, created_at
2. `email_otps`: id, user_id FK, email, otp_hash, purpose, expires_at, attempts, max_attempts, verified_at, invalidated_at, reset_token_hash, reset_token_expires_at, reset_token_used_at, request_ip, created_at
3. `auth_settings`: id (singleton), enable_email_otp_login, enable_otp_password_reset, otp_expiry_minutes, resend_cooldown_seconds, max_verification_attempts, max_resend_requests_per_window, resend_window_minutes, updated_by, updated_at
4. `auth_audit_logs`: id, user_id FK, email, event_type, purpose, success, ip_address, detail, created_at
5. `classrooms`: id, name (unique), program_level, age_group, capacity, lead_teacher_id FK
6. `children`: id, first_name, last_name, date_of_birth, gender, blood_group, allergies, medical_notes, emergency_contact_name, emergency_contact_phone, authorized_pickup_persons, parent_id FK, classroom_id FK, status (`ACTIVE|LEFT`), enrolled_on
7. `attendance`: id, child_id FK, attendance_date, status (`PRESENT|ABSENT|LATE`), check_in_time, check_out_time, dropped_by, picked_up_by, marked_by FK; Unique(child_id, attendance_date)
8. `daily_logs`: id, child_id FK, log_date, mood, meal_status, meal_notes, nap_duration, potty_status, activities_summary, teacher_notes, logged_by FK
9. `fee_invoices`: id, invoice_number (unique), child_id FK, invoice_type, billing_month, admission_fee, books_uniform_fee, activity_fee, tuition_amount, meal_transport_amount, total_amount, due_date, status (`PAID|PENDING|OVERDUE`), paid_date, payment_method, notes
10. `fee_reminder_logs`: id, invoice_id FK, child_id FK, parent_id FK, reminder_date, due_date, message, channel, sent_at; Unique(invoice_id, reminder_date)
11. `announcements`: id, title, message, target_audience, classroom_id FK, created_by FK, created_at
12. `leave_requests`: id, child_id FK (nullable), user_id FK, requester_role, start_date, end_date, reason, status (`PENDING|APPROVED|REJECTED`), reviewed_by FK, created_at
13. `admission_enquiries`: id, child_name, date_of_birth, program_level, parent_name, parent_phone, parent_email, preferred_visit_date, notes, status, created_at
14. `parent_feedback`: id, child_id FK, parent_id FK, teacher_id FK, category, subject, message, status (`OPEN|IN_REVIEW|RESOLVED`), staff_response, responded_by FK, created_at, updated_at
15. `teacher_attendance`: id, teacher_id FK, attendance_date, status (`PRESENT|LATE|HALF_DAY|ABSENT`), check_in_time, check_out_time, remarks, marked_by FK; Unique(teacher_id, attendance_date)
16. `holidays`: id, title, holiday_date, end_date, category, description, created_by FK, created_at
17. `academic_years`: id, name (unique), start_date, end_date, is_current, is_active, created_at
18. `subjects`: id, academic_year_id FK, classroom_id FK, teacher_id FK, name, code, assessment_type (`MARKS|GRADE_SKILL`), max_marks, passing_marks, is_active, created_at; Unique(academic_year_id, classroom_id, name)
19. `exam_patterns`: id, academic_year_id FK, classroom_id FK, name, assessment_type, default_max_marks, default_passing_marks, weightage_percent, start_date, end_date, skill_categories_json, is_active, is_timetable_published, timetable_published_at, is_result_published, result_published_at, created_at
20. `grading_rules`: id, academic_year_id FK, applies_to (`PRIMARY|KINDERGARTEN`), grade_label, min_percentage, max_percentage, remarks_hint, is_passing, sort_order, created_at
21. `exam_schedules`: id, academic_year_id FK, exam_pattern_id FK, classroom_id FK, subject_id FK, teacher_id FK, exam_date, start_time, end_time, max_marks, passing_marks, room_note, created_at; Unique(exam_pattern_id, subject_id)
22. `student_marks`: id, academic_year_id FK, exam_pattern_id FK, classroom_id FK, subject_id FK, child_id FK, assessment_type, attendance_status (`PRESENT|AB|NA`), marks_obtained, max_marks, passing_marks, skill_grade, skill_ratings_json, computed_grade, teacher_remarks, status (`DRAFT|SUBMITTED|APPROVED|REJECTED|PUBLISHED`), review_note, entered_by, updated_by, reviewed_by, submitted_at, reviewed_at, created_at, updated_at
23. `student_result_summaries`: id, academic_year_id FK, exam_pattern_id FK, classroom_id FK, child_id FK, class_teacher_remarks, principal_remarks, is_published, published_at, published_by, updated_by, updated_at
24. `school_activities` & `activity_media` & `school_homepage_config` & `parent_testimonials` & `creator_profile`: Full gallery/video/promo templates (9:16 & 16:9), CMS branding, testimonials, and Meet the Creator config + portrait upload.

---

5. CRITICAL INPUT VALIDATIONS
- Strong passwords everywhere (`UserCreate`, `ChangePasswordRequest`, `ForgotPasswordResetPayload` + UI `PasswordCriteriaBox`): min 8 chars, >=1 letter, >=1 digit, >=1 special char.
- Authorized Pickup Persons: alphabets & spaces only (`^[A-Za-z ]+$`).
- All Phone Numbers (`users.phone`, `emergency_contact_phone`, forms): strictly 10 numeric digits (`^\d{10}$`).
- Marks: `0 <= marks_obtained <= max_marks` unless marked `AB` or `NA`.
- Student creation shows optional `"Proceed to Fee Payment"` checkbox navigating into Fee Ledger.

---

6. INFRASTRUCTURE, DEVOPS & VERIFICATION
- Docker Compose: `postgres:16-alpine` (`postgres_data` volume), `backend` (non-root `appuser`, auto Alembic migrations on lifespan startup, `media_uploads` volume), `frontend` (multi-stage Node build -> Nginx 1.27), optional `caddy` (`https` profile), optional `prometheus` + `grafana` (`monitoring` profile).
- CI/CD (`Jenkinsfile`): Validate compose -> Docker build backend + `ruff check` + `pytest -v` -> Docker build frontend (`tsc -b && vite build`) -> Trivy CVE image scan -> local/remote deploy -> `/health` verification.
- Tests: Cover RBAC, parent isolation, fee structure math, academic workflow, gallery visibility, CMS, Email OTP login/reset across all 3 roles, OTP expiration/attempt lockout/reuse/cooldown/session revocation, and `reset_to_clean_school`.
```
