# Master Rebuild Prompt — Playschool Management System

Copy and paste the prompt below to rebuild this entire fullstack + DevOps project from scratch.

---

```text
Build a complete, production-ready, containerized fullstack Playschool Management System for "Edu Vedha International Play School" (or customizable via constants/env) using the following architecture, features, UI design, and DevOps setup.

### 1. Tech Stack & Container Architecture (3 Core Services + Optional Monitoring & HTTPS)
- Backend: Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic migrations + Pydantic v2 + PyJWT + PBKDF2-HMAC-SHA256 password hashing + prometheus-fastapi-instrumentator + Ruff + Pytest.
- Frontend: React 18 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons, built and served via Nginx 1.27 Alpine (which proxies `/api/` and `/health` to `http://backend:8000` so no localhost URLs are hardcoded in the browser).
- Database: PostgreSQL 16 Alpine with persistent volume `postgres_data` (plus automatic SQLite fallback when `DATABASE_URL` is unset for local development and pytest).
- Reverse Proxy / Free HTTPS: Caddy 2 (`caddy:2-alpine`) under Compose profile `https` on ports `80` and `443` using `{$APP_DOMAIN:3.80.75.215.sslip.io}` with persistent `caddy_data` and `caddy_config` volumes.
- Observability: Prometheus + Grafana under Compose profile `monitoring` (`:9090` and `:3001`) scraping `/metrics` with a pre-provisioned API dashboard (request rate, P95 latency, 5xx errors, process memory).

### 2. School Branding & Sample Dataset (Currency: INR ₹)
- School Name: Edu Vedha International Play School
- Tagline: "Inspiring Minds, Shaping the Future"
- Address: Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana
- Phones: 9666464601, 9666464689
- Links: Instagram (`https://www.instagram.com/edu_vedha/`), Justdial (4.8★ rating)
- Programs / Classrooms: Sunshine Room (Playgroup, 1.8–2.5 yrs), Rainbow Room (Nursery, 2.5–3.5 yrs), Starlight Room (LKG, 3.5–4.5 yrs), Discovery Room (UKG, 4.5–5.5 yrs).
- Seeded Users (`Password123!` default): 1 ADMIN (`admin@eduvedha.edu`), 2 TEACHERs (`ananya.teacher@eduvedha.edu`, `priya.teacher@eduvedha.edu`), 4 PARENTs, 6 students with allergies (e.g., Peanuts, Lactose/Dairy, Dust/Pollen), emergency contacts, authorized pickup persons, attendance records, daily activity logs, INR fee invoices (PAID/PENDING/OVERDUE), announcements, leave requests, and 2 admission enquiries.

### 3. Database Schema & Backend API (`/api/v1/*`)
Create SQLAlchemy models and initial Alembic migration (`0001_initial_schema`) with safe auto-stamp for pre-Alembic databases:
1. `users` (`id`, `full_name`, `email`, `phone`, `role` [ADMIN/TEACHER/PARENT], `password_hash`, `is_active`, `created_at`)
2. `classrooms` (`id`, `name`, `program_level`, `age_group`, `capacity`, `lead_teacher_id`)
3. `children` (`id`, `first_name`, `last_name`, `date_of_birth`, `gender`, `blood_group`, `allergies`, `medical_notes`, `emergency_contact_name`, `emergency_contact_phone`, `authorized_pickup_persons`, `parent_id`, `classroom_id`, `status` [ACTIVE/LEFT], `enrolled_on`)
4. `attendance` (`id`, `child_id`, `attendance_date`, `status` [PRESENT/ABSENT/LATE], `check_in_time`, `check_out_time`, `dropped_by`, `picked_up_by`, `marked_by`)
5. `daily_logs` (`id`, `child_id`, `log_date`, `mood`, `meal_status` [All/Half/None], `meal_notes`, `nap_duration`, `potty_status`, `activities_summary`, `teacher_notes`, `logged_by`)
6. `fee_invoices` (`id`, `invoice_number`, `child_id`, `billing_month`, `tuition_amount`, `meal_transport_amount`, `total_amount`, `due_date`, `status` [PAID/PENDING/OVERDUE], `paid_date`, `payment_method`)
7. `announcements` (`id`, `title`, `message`, `target_audience`, `classroom_id`, `created_by`, `created_at`)
8. `leave_requests` (`id`, `child_id`, `start_date`, `end_date`, `reason`, `status` [PENDING/APPROVED/REJECTED], `reviewed_by`, `created_at`)
9. `admission_enquiries` (`id`, `child_name`, `date_of_birth`, `program_level`, `parent_name`, `parent_phone`, `parent_email`, `preferred_visit_date`, `notes`, `status` [NEW/CONTACTED/VISITED/ENROLLED/CLOSED], `created_at`)

API & Security Requirements:
- Strict RBAC: Parents only see their own children's profiles, attendance, daily logs, invoices, leave requests, and matching announcements.
- Public endpoints: `GET /health`, `GET /api/v1/school-info`, `POST /api/v1/auth/login`, `POST /api/v1/enquiries`.
- Authenticated endpoints: `POST /api/v1/auth/change-password`, `GET /api/v1/dashboard/stats` (counts ACTIVE children), CRUD for classrooms, students (including `PATCH` to mark `LEFT`/`ACTIVE` and `DELETE` cascade for ADMIN), attendance upsert, daily logs, INR fee invoices + `PATCH /fees/{id}/payment`, announcements, leave requests + approval, users directory + enable/disable, and `POST /api/v1/enquiries/{id}/convert` (1-click conversion creating Parent + Child).
- Add sliding-window login rate limiting (`429` after 25 attempts/60s/IP), HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), and non-root `appuser` in `backend/Dockerfile`.

### 4. Creative 3D Glassmorphism UI Design
- Backdrop: Soft-focus sunlit Montessori classroom photo (`public/edu-vedha-bg.jpg`) with subtle atmospheric tint so frosted glass panels visibly refract depth.
- Sidebar & Showcase: Deep Royal-Blue 3D frosted glass (`.glass-royal`) matching the circular school crest logo (`public/edu-vedha-logo.png`), glowing active nav pills, Campus Desk info card, and Change Password / Sign out controls.
- Login Page: Unified split 3D glass card with royal-blue showcase on the left (crest, tagline, 4.8★ rating, color-coded program pills, address, phones, "Book a Campus Visit" modal) and frosted-white login form on the right (segmented Admin/Teacher/Parent tabs, password visibility toggle).
- Dashboard: Hero welcome banner with quick-action pills, two smoky 3D glass KPI cards with glowing SVG radial donut rings (Attendance % and INR Fee Collection), 4 color-tinted 3D Classroom Pods (Amber/Sky/Violet/Emerald) with student initials avatars and capacity rings, Allergy Safety Watch banner, and Parent Diary timeline.
- Inner Pages:
  - Students & Safety: Search, classroom filter, Active/Left status filter, gradient initials avatars, Allergy Alert shields, Mark Left / Reactivate, and Delete confirmation modal.
  - Fees & Billing: INR `₹` formatted ledger, Mark Paid (UPI), and Printable Official School Fee Receipt modal featuring school logo, address, phone numbers, itemized table, and tilted green `PAID (UPI)` rubber-stamp.
  - Daily Diary: Classroom filter pills, storybook cards with mood pills, structured Activities/Meals/Nap/Potty tiles, and teacher quote bubbles.
  - Admissions & Staff/Parents: Enquiry pipeline with 1-click Enroll Student modal and Admin user directory with Enable/Disable toggles.

### 5. DevOps, Testing & Automation Files
- `Jenkinsfile`: Declarative pipeline supporting `DEPLOY_TARGET` (`local` default for single-EC2 Jenkins+Docker, `ssh-ec2`, `skip`), `ENABLE_HTTPS`, `RUN_SECURITY_SCAN`, `STRICT_TRIVY_SCAN`. Stages: Checkout -> `docker compose config -q` -> build backend & run `ruff check app tests && pytest -v` -> build frontend -> Trivy scan (`--ignore-unfixed`) -> deploy & verify `http://localhost:3000/health` -> prune old images.
- `scripts/backup-postgres.sh` & `scripts/restore-postgres.sh` for daily gzipped `pg_dump` backups to AWS S3 (`--sse AES256`) with 7-day local retention.
- `backend/tests/test_api.py` covering `/health`, `/metrics`, Alembic version, RBAC isolation, attendance, daily logs, INR fees, leaves, enquiry conversion, user management, password change, and student archive/delete.
```
