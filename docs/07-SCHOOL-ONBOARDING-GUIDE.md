# 07 — New School Onboarding & White-Label Guide

Use this guide whenever onboarding a **new school client**. It provides the exact intake checklist, exact configuration file/screen mapping in the codebase, the end-to-end launch workflow, and an honest multi-school architecture assessment.

---

## A. School Information to Collect (Client Intake Checklist)

> **Security Rule:** Never ask a school client to send passwords, Google App Passwords, or private credentials over ordinary WhatsApp chats, Word documents, or unencrypted emails. Share an encrypted secret link or have the client generate initial secrets directly after handover.

### 1. School Identity
- [ ] Official full school name & short name / acronym
- [ ] High-resolution circular/square school logo (PNG/JPG) & optional campus banner photo (16:9)
- [ ] School registration / affiliation details (if required for receipts/scorecards)
- [ ] Full campus address (street, locality, city, state, PIN code)
- [ ] Primary contact phone numbers & official public contact email
- [ ] Website domain (custom domain or `<EC2-IP>.sslip.io`)
- [ ] School motto / tagline, Vision, Mission, Teaching Philosophy, Learning Environment summary
- [ ] Preferred brand colour accents (if customizing beyond the default Aqua-Mint & Royal-Blue Liquid Glass theme)

### 2. Management Information
- [ ] Principal full name (used on scorecards & executive header)
- [ ] Primary Administrator name & authorized email (initial `ADMIN` portal login)
- [ ] Authorized billing/technical point of contact & emergency escalation phone

### 3. Academic Information
- [ ] Active academic year (e.g., `2026-27`, start date, end date)
- [ ] Standards / classes offered (Pre-Primary: Playgroup–UKG; Primary: 1st–5th Std; extendable to 12th Std)
- [ ] Classroom / section names, age groups, and seat capacities (e.g., *Nursery – Section A (15 seats)*)
- [ ] Subjects per class, subject codes, max/passing marks, and Kindergarten skill categories
- [ ] Examination patterns per class (e.g., Unit Test 1/2, Quarterly, Half-Yearly, Annual) & grading band scale
- [ ] School holiday calendar & working hours (`Mon – Sat · 8:45 AM – 3:30 PM`)
- [ ] Annual class promotion policy (Note: weekly class period timetables are currently **Planned / Not Implemented**)

### 4. Staff, Student & Parent Onboarding Datasets
- [ ] **Teachers list:** Full name, unique email, 10-digit mobile number, assigned classroom / subjects
- [ ] **Parents list:** Full name, unique email (for portal login & Email OTP), 10-digit phone number
- [ ] **Students list:** First/Last name, DOB, gender, blood group, known allergies & medical notes, emergency contact name & 10-digit phone, alphabetic authorized pickup relationship(s) (`Mother`, `Father`, `Brother`, `Sister`), assigned classroom, linked parent email
- *(Note: Bulk CSV/Excel importer is **Not Implemented**; records are entered via UI or a one-time Python import script against `/api/v1`.)*

### 5. Fee Structure Information (INR `₹`)
- [ ] Tiered tuition fee schedule per standard (annual & Term 1 / Term 2 / Term 3 split)
- [ ] One-time Joining Day fees: Admission Fee, Books & Uniform package, Activity Fee
- [ ] Due dates & reminder window (default 3 days before due date)
- *(Note: Late fee auto-penalties, percentage concessions/scholarships, and live UPI payment gateways like Razorpay are **Not Implemented / Planned**; Admin records payments manually as UPI/Card/Cash/Bank Transfer.)*

### 6. Website, Media & Technical Information
- [ ] Domain registrar / DNS access (for setting `A` record to server IP)
- [ ] Cloud/server ownership (AWS EC2, physical server, DigitalOcean, etc.)
- [ ] Gmail + 2-Step Verification Google App Password (or dedicated SMTP provider) for Email OTP delivery
- [ ] Target AWS S3 bucket / backup destination & retention policy (e.g., 7–30 days)
- [ ] Estimated students, teachers, parents, concurrent users, and media volume (photos/videos)

---

## B. Exact School Configuration Mapping

Every collected requirement maps directly to the files, database models, and UI screens verified in the repository:

| School Information | Exact Configuration Location in Codebase / UI | Persistence Type |
| :--- | :--- | :--- |
| **School Name, Tagline, About, Vision, Mission, Address, Phones, Email, Timings, Map, Socials** | UI: **Homepage CMS** (`HomepageCmsPage.tsx`) · DB: `school_homepage_config` (`HomepageConfig`) · Fallback: `frontend/src/constants/school.ts` (`SCHOOL_INFO`) | DB (`PUT /api/v1/homepage`) + TS fallback |
| **School Logo & Campus Photo** | Static files: `frontend/public/edu-vedha-logo.png`, `frontend/public/edu-vedha-bg.jpg`, `frontend/index.html` `<title>` + `HomepageConfig.logo_url` | Static Nginx assets (replace before Docker build) |
| **Academic Year** | UI: **Academics & Exams → Academic Years** · DB: `academic_years` | DB (`POST /api/v1/academics/years`) |
| **Classes / Sections & Capacities** | UI: **Classrooms** (`ClassroomsPage.tsx`) · DB: `classrooms` | DB (`POST /api/v1/classrooms`) |
| **Teachers & Parents Accounts** | UI: **Staff & Parents** (`UsersPage.tsx`) · DB: `users` (`role="TEACHER" / "PARENT"`) | DB (`POST /api/v1/users`) |
| **Students & Safety Profiles** | UI: **Students & Safety** (`StudentsPage.tsx`) · DB: `children` | DB (`POST /api/v1/children`) |
| **Subjects & Assigned Teachers** | UI: **Academics & Exams → Subjects** · DB: `subjects` | DB (`POST /api/v1/academics/subjects`) |
| **Exam Patterns, Grading Scale & Schedules** | UI: **Academics & Exams → Exam Patterns / Timetable** · DB: `exam_patterns`, `grading_rules`, `exam_schedules` | DB (`/api/v1/academics/*`) |
| **Fee Tier Amounts (Tuition/Adm/Books/Activity)** | Backend constant `FEE_TIERS` in [backend/app/routers/fees.py](../backend/app/routers/fees.py#L28-L95) | Code config (redeploy image if custom amounts needed) |
| **Public Website Open/Close Admissions & Reviews** | UI: **Homepage CMS** → `admissions_open`, testimonials (`parent_testimonials`) | DB (`PUT /api/v1/homepage`) |
| **Meet the Creator Section Toggle / Hide** | UI: **Homepage CMS → Meet the Creator** (`is_visible: false` if school prefers hiding developer bio) | DB (`PUT /api/v1/creator`) |
| **Email OTP Policy (Enabled, Expiry, Cooldown, Attempts)** | UI: **Staff & Parents → Email OTP Settings** · DB: `auth_settings` | DB (`PUT /api/v1/auth/admin/settings`) |
| **Gmail SMTP Credentials** | Host `.env`: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Host env vars (`docker-compose.yml`) |
| **Domain, HTTPS & CORS** | Host `.env`: `APP_DOMAIN`, `PUBLIC_APP_URL`, `CORS_ORIGINS` → used by [deploy/Caddyfile](../deploy/Caddyfile) & [config.py](../backend/app/config.py) | Host env vars |
| **Demo Quick-Fill Removal** | [frontend/src/pages/LoginPage.tsx](../frontend/src/pages/LoginPage.tsx) — remove `ADMIN_DEMO` before handing to real clients | Frontend TSX |

---

## C. End-to-End New School Deployment Workflow

1. **Collect Requirements:** Complete Section A checklist with the school owner/Principal.
2. **Choose Hosting Model:** Decide between single-server Docker (`t3.small`/`t3.medium` EC2 or physical Ubuntu server) or split App + Managed RDS (see [11-DEPLOYMENT-AWS-EC2.md](./11-DEPLOYMENT-AWS-EC2.md)).
3. **Prepare Branded Branch / Fork:** Replace `frontend/public/edu-vedha-logo.png`, `frontend/index.html` `<title>`, `frontend/src/constants/school.ts` fallback constants, and `FEE_TIERS` in `fees.py` if custom fee tiers differ. Remove `ADMIN_DEMO` quick sign-in in `LoginPage.tsx`.
4. **Provision Server & Domain:** Point DNS `A` record (e.g., `portal.newschool.in` → server IP) and open firewall/security group ports `80` and `443`.
5. **Initialize Clean Production Database:** Set `SEED_ON_STARTUP=false` in `.env` so startup runs Alembic `0001`–`0015` and calls `ensure_minimal_admin_and_classrooms` (no demo student leakage!). If wiping an existing staging test DB, run `python -m app.reset_db`.
6. **Configure Secrets in `.env`:** Unique `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, `APP_DOMAIN`, `CORS_ORIGINS`, `PUBLIC_APP_URL`, `GRAFANA_ADMIN_PASSWORD`, and school Gmail App Password (`SMTP_*`).
7. **Deploy with Docker Compose & HTTPS:** Run `docker compose --profile https up --build -d`.
8. **Configure School Content in Admin Portal:** Sign in as Admin (`admin@eduvedha.edu` initially or create real Principal email and deactivate default) → **Change Password** → update **Homepage CMS**, **Staff & Parents → Email OTP Settings**, **Classrooms**, **Holidays**, and **Academics** (seed/customize subjects, exam patterns, grading rules).
9. **Onboard Staff, Parents & Students:** Add Teachers (`UsersPage`), Parents (`UsersPage`), and Students (`StudentsPage` → optional **Proceed to Fee Payment**).
10. **Verify All Three Portals & OTP Emails:** Test Password + Email OTP login & Forgot Password reset for 1 Admin, 1 Teacher, and 1 Parent account; print 1 fee receipt and 1 scorecard PDF.
11. **Enable Monitoring & Off-Site Backups:** Start `--profile monitoring` and configure cron running [scripts/backup-postgres.sh](../scripts/backup-postgres.sh) to AWS S3 (`S3_BACKUP_BUCKET`).
12. **Handover & Training:** Share [ADMIN-USER-GUIDE.md](./user-guides/ADMIN-USER-GUIDE.md), [TEACHER-USER-GUIDE.md](./user-guides/TEACHER-USER-GUIDE.md), and [PARENT-USER-GUIDE.md](./user-guides/PARENT-USER-GUIDE.md) with staff and families.

---

## D. Multi-School Architecture Assessment

### Does the current application support multiple schools in one deployment?
**No. Multi-tenancy is Not Implemented.** Inspecting [backend/app/models.py](../backend/app/models.py) confirms:
- Zero tables carry a `school_id` or `tenant_id` foreign key.
- `HomepageConfig`, `CreatorProfile`, and `AuthSettings` operate as singletons (`id=1`).
- Static fallback files (`logo_url`, `SCHOOL_INFO`) assume one school per frontend build.

### Option Comparison for Multi-School Clients

| Criterion | Model 1: Isolated Stack & DB per School **(Recommended Today)** | Model 2: Shared App & Shared DB with Tenant Isolation *(Future)* |
| :--- | :--- | :--- |
| **Readiness** | **Supported today** with zero schema rewrite | **Requires major refactor** across all 24 tables, 20 routers & uploads |
| **Data Privacy & Blast Radius** | Physical DB isolation (`postgres_data_<school>`); impossible for SQL bugs to leak another school's students | Logical `WHERE school_id = ?` isolation; one missed filter risks cross-school leakage |
| **Custom Fees, Branding & Subdomains** | Native per deployment (`school1.yourdomain.com`, `school2.yourdomain.com`) | Requires dynamic DB loading for fee tiers, logos, and per-tenant SMTP settings |
| **Backup / Offboarding a Client** | Export one `pg_dump` file & `media_uploads` archive; clean termination | Requires filtered partial export & cascading deletes across 24 tables |
| **Infrastructure Cost** | ~\$12–\$25/mo per small school EC2/VPS (or co-locate 2–4 small stacks on one 8 GB server on distinct internal ports behind Caddy/Nginx) | Lowest per-school compute marginal cost once onboarding >15–20 schools |

### What Would Be Needed If You Later Build Shared Multi-Tenancy
1. Add `schools` table (`id`, `slug`, `subdomain`, `is_active`, custom SMTP JSON/encrypted secret, fee tier JSON, branding).
2. Add `school_id` foreign key + composite indexes on **every** tenant-owned table (`users`, `classrooms`, `children`, `attendance`, `fee_invoices`, `school_activities`, `auth_audit_logs`, etc.) and convert singletons to keyed by `school_id`.
3. Resolve tenant automatically on every request (`Host` subdomain header + verified JWT `school_id` claim) inside a mandatory FastAPI dependency or PostgreSQL Row-Level Security (RLS).
4. Isolate uploaded files under `/app/uploads/school_<id>/...` and generate school-scoped reports/backups.

**Recommendation:** Use **Separate Application Stack + Separate Database per School** until you manage >10 schools concurrently. It guarantees strict child-data privacy and requires zero risky multi-tenant rewrites.

---

## Related Documentation
- [06-CONFIGURATION-GUIDE.md](./06-CONFIGURATION-GUIDE.md)
- [11-DEPLOYMENT-AWS-EC2.md](./11-DEPLOYMENT-AWS-EC2.md)
- [15-PRODUCTION-READINESS-CHECKLIST.md](./15-PRODUCTION-READINESS-CHECKLIST.md)
