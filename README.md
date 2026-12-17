<div align="center">
  <img src="frontend/public/edu-vedha-logo.png" alt="School Crest Logo" width="110" />
  <h1>Full-Stack School &amp; Playschool Management System</h1>
  <p><strong>Reference Campus:</strong> Edu Vedha International Play School · Vanasthalipuram, Hyderabad</p>
  <p>
    Spatial 3D Public Website · Unified Admin, Teacher &amp; Parent Portals · Email OTP Auth · Tiered INR (₹) Fees · Exams &amp; PDF Scorecards · Activity Gallery &amp; Promo Studio
  </p>
</div>

---

## 1. Project Overview & Objectives

A self-hosted, production-oriented **School & Playschool Management Application** tailored for **Playgroup, Nursery, LKG, UKG, and 1st–5th Standard** (academic and fee tiers extensible up to **12th Standard**).

### Core Objectives
1. **Eliminate Per-Student SaaS Fees:** Run completely self-hosted in 3 Docker containers (`frontend`, `backend`, `postgres`) on AWS EC2, physical servers, or any cloud VM.
2. **Unify Campus Operations & Parent Trust:** Combine child medical safety, attendance, daily parent diaries, INR (`₹`) fee invoicing/receipts, exam scorecards, and curated media sharing in one platform.
3. **Secure Unified Authentication:** Single JWT + Email OTP architecture across **Admin**, **Teacher**, and **Parent** portals with brute-force limits, session revocation, and zero role impersonation.
4. **White-Label Portability:** Rebrand cleanly for any new school using [docs/07-SCHOOL-ONBOARDING-GUIDE.md](./docs/07-SCHOOL-ONBOARDING-GUIDE.md) and rebuild from zero using [docs/rebuild/COMPLETE-APPLICATION-REBUILD-PROMPT.md](./docs/rebuild/COMPLETE-APPLICATION-REBUILD-PROMPT.md).

---

## 2. Main Features & Portals

| Feature Area | Key Capabilities (Verified Implemented) |
| :--- | :--- |
| **Authentication & Email OTP** | Password Login, 6-digit **Email OTP Login**, 3-step **Forgot Password OTP Reset** (revokes prior sessions via `token_version`), Old-Password Change, Gmail SMTP delivery, Admin OTP policy & audit logs. |
| **Public 3D School Website** | Interactive Three.js 3D campus hero, animated intro player, About/Vision/Mission, Classes showcase, Approved Activities gallery, Testimonials, Inline Admission Enquiry form, Google Map + Contact, Admin CMS & optional **Meet the Creator** showcase. |
| **Admin Portal (`ADMIN`)** | Executive Campus Hub analytics, Lead-to-Student 1-click conversion, Classroom Pods, Student registration (`ACTIVE`/`LEFT`/Delete) + *Proceed to Fee Payment*, Staff/Parent directory, Teacher attendance, Leave approvals, Concerns overview, Fee plans/receipts/reminders, Subjects/Exams/Marks Review/Scorecard publishing, Activity moderation. *(Principal and Admin share `ADMIN`.)* |
| **Teacher Portal (`TEACHER`)** | Student safety & allergy watch, Daily student attendance + corrections, Parent Daily Diary logs, Draft/Submit numeric marks & KG skill assessments, Class Teacher scorecard remarks, Resolve assigned Parent Concerns, Upload class photos/videos, Teacher leave requests. Blocked from school finances & fee ledgers. |
| **Parent Portal (`PARENT`)** | Child-owned isolation (`Child.parent_id == user.id`), Multi-child selector, Live diary/attendance/allergy view, Published exam timetables & printable PDF scorecards, INR Fee Ledger + official branded receipts + 3-day reminders, Leave applications, Concern submission with teacher assignment, Approved *My Child's Activities* gallery. |
| **Not Implemented / Planned** | Weekly/daily class period timetable (only Exam Timetables exist), Separate `PRINCIPAL` RBAC role, Automated background cron emails/SMS/WhatsApp push alerts, Multi-tenant shared DB, S3 media offloading (`media_uploads` uses local Docker volume). |

### Visual Assets in Repository
| Campus Backdrop | Sample Classroom Activity | Sample Art Studio |
| :---: | :---: | :---: |
| ![Campus Backdrop](frontend/public/edu-vedha-bg.jpg) | ![Classroom Learning](frontend/public/samples/classroom-learning.jpg) | ![Art & Craft](frontend/public/samples/art-craft.jpg) |

---

## 3. Technology Stack

- **Frontend:** React 18, TypeScript 5.6, Vite 6, Tailwind CSS v4, Three.js (`^0.187`), Framer Motion (`^15`), GSAP (`^3.15`), Lucide React
- **Reverse Proxy & TLS:** Nginx 1.27 Alpine (100 MB upload support, security headers, gzip) + Caddy 2 Alpine (free automatic Let's Encrypt HTTPS via `APP_DOMAIN` / `sslip.io`)
- **Backend API:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic (15 migrations `0001`–`0015`), PyJWT, stdlib `PBKDF2-HMAC-SHA256` & `HMAC-SHA256`, Gmail `smtplib`
- **Database:** PostgreSQL 16 Alpine (`psycopg` v3 driver; SQLite fallback for local dev/pytest)
- **Monitoring, CI/CD & Security:** Prometheus + Grafana, Jenkins (`Jenkinsfile`), Trivy CVE container scan, Ruff, Pytest + httpx, automated S3 PostgreSQL backup scripts

---

## 4. System Architecture & CI/CD Diagrams

### Runtime Container Architecture
```mermaid
flowchart LR
    Browser["Browser<br/>Admin · Teacher · Parent · Public"] -->|HTTPS :443| Caddy["Caddy 2<br/>Auto TLS (:80/:443)"]
    Caddy -->|HTTP :80| Frontend["Nginx + React SPA<br/>(Port 3000)"]
    Frontend -->|"/api/* & /health"| Backend["FastAPI (:8000)<br/>Non-root appuser"]
    Backend -->|SQLAlchemy + Alembic| DB[("PostgreSQL 16<br/>postgres_data (:5432)")]
    Backend -->|Photos & Videos| Media[("media_uploads<br/>/app/uploads")]
    Backend -->|OTP Emails| SMTP["Gmail SMTP (:587/:465)"]
    Prom["Prometheus (:9090)"] -->|"/metrics"| Backend
    Grafana["Grafana (:3001)"] --> Prom
```

### CI/CD Pipeline (`Jenkinsfile`)
```mermaid
flowchart LR
    Git["Git Push (main)"] --> Cfg["docker compose config -q"]
    Cfg --> BE["Build Backend Image<br/>ruff check + pytest (20 tests)"]
    BE --> FE["Build Frontend Image<br/>tsc -b + vite build"]
    FE --> Trivy["Trivy CVE Scan<br/>(HIGH/CRITICAL)"]
    Trivy --> Deploy["Deploy Containers<br/>docker compose --profile https up -d"]
    Deploy --> Health["Wait for /health 200 OK"]
```

---

## 5. Database Information

- **24 PostgreSQL Tables:** `users`, `email_otps`, `auth_settings`, `auth_audit_logs`, `classrooms`, `children`, `attendance`, `daily_logs`, `fee_invoices`, `fee_reminder_logs`, `announcements`, `leave_requests`, `admission_enquiries`, `parent_feedback`, `teacher_attendance`, `holidays`, `academic_years`, `subjects`, `exam_patterns`, `grading_rules`, `exam_schedules`, `student_marks`, `student_result_summaries`, `school_activities`, `activity_media`, `school_homepage_config`, `parent_testimonials`, `creator_profile`.
- **Automatic Migrations:** Backend executes `run_migrations()` (`alembic upgrade head`) on container startup ([backend/app/migrate.py](./backend/app/migrate.py)).
- Full schema & scaling guidance: [docs/05-DATABASE-DOCUMENTATION.md](./docs/05-DATABASE-DOCUMENTATION.md) · [docs/13-DATABASE-SCALING-STRATEGY.md](./docs/13-DATABASE-SCALING-STRATEGY.md)

---

## 6. Project Directory Structure

```text
Playschool-Management-System/
├── backend/
│   ├── alembic/versions/        # 15 sequential Alembic migrations (0001..0015)
│   ├── app/
│   │   ├── routers/             # 20 FastAPI API routers under /api/v1
│   │   ├── services/            # email_service.py (EmailProvider + Gmail SMTP)
│   │   ├── auth.py, security.py # JWT, token_version, PBKDF2, HMAC OTP helpers
│   │   ├── models.py, schemas.py# 24 ORM models + Pydantic validation contracts
│   │   ├── main.py, migrate.py  # App entrypoint, health, Prometheus /metrics
│   │   └── seed.py, reset_db.py # Optional dev demo seeder & clean school reset
│   ├── tests/test_api.py        # 20-test end-to-end FastAPI TestClient suite
│   ├── Dockerfile & requirements.txt
├── frontend/
│   ├── public/                  # Static school logo, backdrop & sample imagery
│   ├── src/
│   │   ├── api/, context/, utils/, constants/
│   │   ├── components/          # Layout, 3D heroes, Exam/Marks/Scorecards/Studio UIs
│   │   └── pages/               # Public Home, Login/OTP, and portal dashboards
│   ├── nginx.conf & Dockerfile
├── deploy/Caddyfile             # Automatic Let's Encrypt HTTPS proxy
├── monitoring/                  # Prometheus config & Grafana dashboard provisioning
├── scripts/                     # backup-postgres.sh, restore-postgres.sh, reset-clean-db.sh
├── jenkins/                     # Jenkins setup guide & deploy helpers
├── docs/                        # Comprehensive architecture, onboarding, deployment, user guides & rebuild docs
├── docker-compose.yml
├── Jenkinsfile
└── .env.example
```

---

## 7. Quick Start: Local Development vs Docker

### A. Local Development (Without Docker)
1. **Backend (uses local SQLite `playschool.db` automatically when `DATABASE_URL` is unset):**
   ```bash
   cd backend
   python -m venv .venv
   # Windows: .\.venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
   Open Swagger API docs at `http://localhost:8000/docs`.
2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.
3. **Run Quality Checks & Automated Tests:**
   ```bash
   cd backend && ruff check app tests && pytest -v
   cd frontend && npm run build
   ```

### B. Docker Compose Deployment (Recommended)
1. Create your private environment file from the template:
   ```bash
   cp .env.example .env
   chmod 600 .env
   ```
2. Update `.env` with strong `POSTGRES_PASSWORD`, `DATABASE_URL`, `JWT_SECRET_KEY` (`openssl rand -hex 32`), `APP_DOMAIN`, `CORS_ORIGINS`, `PUBLIC_APP_URL`, `SEED_ON_STARTUP=false`, and Gmail App Password credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
3. Start the core 3 containers + Caddy HTTPS proxy:
   ```bash
   docker compose --profile https up --build -d
   curl -fsS http://localhost:3000/health
   ```
4. *(Optional)* Start Prometheus (`:9090`) & Grafana (`:3001`):
   ```bash
   docker compose --profile https --profile monitoring up -d
   ```

---

## 8. Database Initialization, Sample Accounts & Login

- **Production (`SEED_ON_STARTUP=false`):** Startup runs Alembic migrations (`0001`–`0015`) and initializes 1 `ADMIN` (`admin@eduvedha.edu`), 9 classrooms (`Playgroup`–`5th Std`), and Academic Year `2026-27` with zero sample students.
- **Dev / Demo (`SEED_ON_STARTUP=true`):** Seeds starter accounts (password `Password123!`—**change immediately before public exposure!**):
  - **Admin:** `admin@eduvedha.edu`
  - **Teachers:** `ananya.teacher@eduvedha.edu`, `priya.teacher@eduvedha.edu`
  - **Parents:** `rajesh.parent@example.com`, `sneha.parent@example.com`, `vikram.parent@example.com`
- **How to Log In:**
  - **Password Login:** Enter registered email + password.
  - **Email OTP Login:** Enter registered email → **Send OTP** → verify 6-digit email code (5-min validity).
  - **Forgot Password:** Enter email → verify 6-digit OTP → set & confirm new password without knowing old password (invalidates older active sessions).
- **Wipe Demo Records Cleanly:** Run `docker exec playschool-backend python -m app.reset_db`.

---

## 9. Production Operations, Backups, Security & Troubleshooting Overview

- **Deployment Targets:** Ubuntu Physical Server ([docs/10](./docs/10-DEPLOYMENT-PHYSICAL-SERVER.md)), AWS EC2 + Jenkins ([docs/11](./docs/11-DEPLOYMENT-AWS-EC2.md)), DigitalOcean / Hetzner / Azure / GCP + Sizing & Cost Comparison ([docs/12](./docs/12-DEPLOYMENT-OTHER-CLOUD.md)).
- **PostgreSQL Scaling & Backups:** Daily encrypted S3 snapshots via [scripts/backup-postgres.sh](./scripts/backup-postgres.sh) & recovery via [scripts/restore-postgres.sh](./scripts/restore-postgres.sh) (plus `media_uploads` volume archive); RDS migration plan in [docs/13-DATABASE-SCALING-STRATEGY.md](./docs/13-DATABASE-SCALING-STRATEGY.md).
- **Security & Readiness:** Remove the `ADMIN_DEMO` quick sign-in in `LoginPage.tsx` before handing over to clients, keep `.env` private (`chmod 600`), restrict ports `5432`, `8000`, `8080`, `9090`, `3001` from public access, and verify [docs/15-PRODUCTION-READINESS-CHECKLIST.md](./docs/15-PRODUCTION-READINESS-CHECKLIST.md).
- **Troubleshooting:** Fixes for Nginx `502`, Alembic `varchar(32)`, `.env` Jenkins permissions, Gmail App Passwords, and `sslip.io` HTTPS are documented in [docs/09-TROUBLESHOOTING.md](./docs/09-TROUBLESHOOTING.md).

---

## 10. Complete Documentation Index

| Document | Audience / Topic |
| :--- | :--- |
| [01-PROJECT-OVERVIEW.md](./docs/01-PROJECT-OVERVIEW.md) | Vision, stakeholders, goals & implementation status matrix |
| [02-TECHNOLOGY-STACK.md](./docs/02-TECHNOLOGY-STACK.md) | Verified frameworks, packages, versions & rationale |
| [03-FEATURES-AND-FUNCTIONALITY.md](./docs/03-FEATURES-AND-FUNCTIONALITY.md) | Deep module specs, permissions, rules & planned gaps |
| [04-ARCHITECTURE.md](./docs/04-ARCHITECTURE.md) | Container topology, OTP sequence diagram & multi-tenant check |
| [05-DATABASE-DOCUMENTATION.md](./docs/05-DATABASE-DOCUMENTATION.md) | Complete ERD, 24 tables & 15 Alembic migrations |
| [06-CONFIGURATION-GUIDE.md](./docs/06-CONFIGURATION-GUIDE.md) | All environment variables, Gmail SMTP setup & env isolation |
| [07-SCHOOL-ONBOARDING-GUIDE.md](./docs/07-SCHOOL-ONBOARDING-GUIDE.md) | New client intake checklist, config mapping, launch workflow & multi-school model |
| [08-SECURITY-AND-BACKUP.md](./docs/08-SECURITY-AND-BACKUP.md) | App/host/DB hardening, privacy rules & backup automation |
| [09-TROUBLESHOOTING.md](./docs/09-TROUBLESHOOTING.md) | Solutions for common CI/CD, Docker, Alembic, SMTP & TLS errors |
| [10-DEPLOYMENT-PHYSICAL-SERVER.md](./docs/10-DEPLOYMENT-PHYSICAL-SERVER.md) | On-premise Ubuntu Server hardware, RAID, UPS, Docker & Nginx setup |
| [11-DEPLOYMENT-AWS-EC2.md](./docs/11-DEPLOYMENT-AWS-EC2.md) | AWS EC2, EBS, Route 53, IAM, S3, RDS & 4 architecture tiers |
| [12-DEPLOYMENT-OTHER-CLOUD.md](./docs/12-DEPLOYMENT-OTHER-CLOUD.md) | DigitalOcean, Hetzner, Azure, GCP, Capacity Sizing & INR/USD cost optimization |
| [13-DATABASE-SCALING-STRATEGY.md](./docs/13-DATABASE-SCALING-STRATEGY.md) | `postgres_data` deep dive, Managed PG comparison & RDS migration plan |
| [14-MAINTENANCE-AND-MONITORING.md](./docs/14-MAINTENANCE-AND-MONITORING.md) | Prometheus/Grafana dashboards, Postgres queries & maintenance cadence |
| [15-PRODUCTION-READINESS-CHECKLIST.md](./docs/15-PRODUCTION-READINESS-CHECKLIST.md) | Pre-launch sign-off & observed production gaps |
| [ADMIN-USER-GUIDE.md](./docs/user-guides/ADMIN-USER-GUIDE.md) | Step-by-step Administrator / Principal portal manual |
| [TEACHER-USER-GUIDE.md](./docs/user-guides/TEACHER-USER-GUIDE.md) | Step-by-step Teacher portal manual |
| [PARENT-USER-GUIDE.md](./docs/user-guides/PARENT-USER-GUIDE.md) | Step-by-step Parent portal manual |
| [docs/deployment/*](./docs/deployment/docker/README.md) | Quick runbooks: [Physical](./docs/deployment/physical-server/README.md) · [AWS EC2](./docs/deployment/aws-ec2/README.md) · [Other Cloud](./docs/deployment/other-cloud/README.md) · [Docker](./docs/deployment/docker/README.md) · [Nginx](./docs/deployment/nginx/README.md) · [SSL](./docs/deployment/ssl/README.md) · [Backup/Restore](./docs/deployment/backup-restore/README.md) |
| [COMPLETE-APPLICATION-REBUILD-PROMPT.md](./docs/rebuild/COMPLETE-APPLICATION-REBUILD-PROMPT.md) | Standalone prompt to rebuild the entire application from zero |
| [DATABASE-REBUILD-PLAN.md](./docs/rebuild/DATABASE-REBUILD-PLAN.md) | Alembic schema reconstruction plan (`0001`–`0015`) |
| [IMPLEMENTATION-ROADMAP.md](./docs/rebuild/IMPLEMENTATION-ROADMAP.md) | 12-phase engineering roadmap with acceptance criteria |
