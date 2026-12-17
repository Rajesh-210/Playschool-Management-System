# 03 — Features and Functionality

This document inventories every module verified in `backend/app/routers/` and `frontend/src/pages/`. Modules that do not yet exist in code are explicitly marked **Not Implemented** or **Planned**.

---

## Module Matrix Overview

| Module | Status | Primary Roles | API Prefix | Frontend Screen |
| :--- | :--- | :--- | :--- | :--- |
| Authentication, Email OTP & Recovery | **Implemented** | Public, `ADMIN`, `TEACHER`, `PARENT` | `/api/v1/auth` | `LoginPage.tsx`, `Layout.tsx`, `UsersPage.tsx` |
| Campus Hub Analytics Dashboard | **Implemented** | `ADMIN`, `TEACHER`, `PARENT` (role-scoped) | `/api/v1/dashboard` | `DashboardPage.tsx` |
| School Settings & Homepage CMS | **Implemented** | Public (read), `ADMIN` (write) | `/api/v1/homepage`, `/api/v1/school-info` | `HomepageCmsPage.tsx`, `HomePage.tsx` |
| Admissions Pipeline & Conversion | **Implemented** | Public (submit), `ADMIN` / `TEACHER` (view), `ADMIN` (convert) | `/api/v1/enquiries` | `AdmissionsPage.tsx`, `LoginPage.tsx`, `HomepageAdmissionsContact.tsx` |
| Classrooms & Standards | **Implemented** | `ADMIN` (full), `TEACHER` (read), `PARENT` (child-scoped) | `/api/v1/classrooms` | `ClassroomsPage.tsx` |
| Students & Safety Profiles | **Implemented** | `ADMIN` (full), `TEACHER` (view/update), `PARENT` (own children) | `/api/v1/children` | `StudentsPage.tsx` |
| Staff & Parent Directory | **Implemented** | `ADMIN` (create/toggle/settings), `TEACHER` (list) | `/api/v1/users` | `UsersPage.tsx` |
| Student & Teacher Attendance | **Implemented** | `ADMIN`, `TEACHER` (student mark + view), `PARENT` (own child view) | `/api/v1/attendance`, `/api/v1/teacher-attendance` | `AttendancePage.tsx` |
| Parent Daily Diary | **Implemented** | `ADMIN`, `TEACHER` (write/read), `PARENT` (own child read) | `/api/v1/daily-logs` | `DailyLogsPage.tsx` |
| Tiered 3-Term Fees, Receipts & Reminders | **Implemented** | `ADMIN` (full), `PARENT` (own child invoices & reminders) | `/api/v1/fees` | `FeesPage.tsx` |
| Academic Years, Subjects & Exam Setup | **Implemented** | `ADMIN` (configure/publish), `TEACHER` / `PARENT` (scoped view) | `/api/v1/academics` | `AcademicsPage.tsx`, `ExamSetupPanels.tsx` |
| Marks Entry, Review & Scorecards | **Implemented** | `TEACHER` (enter/submit), `ADMIN` (review/approve/publish), `PARENT` (view published) | `/api/v1/academics/marks`, `/api/v1/academics/scorecards` | `MarksEntryPanel.tsx`, `ScorecardsPanel.tsx` |
| Notices & Leave Request Approvals | **Implemented** | `ADMIN` (notices + approve leaves), `TEACHER` / `PARENT` (submit/track leaves) | `/api/v1/announcements`, `/api/v1/leaves` | `AnnouncementsLeavesPage.tsx` |
| Parent Feedback & Concerns | **Implemented** | `PARENT` (create/delete own open), `TEACHER` (resolve assigned), `ADMIN` (all) | `/api/v1/feedback` | `FeedbackPage.tsx` |
| Holidays & Academic Calendar | **Implemented** | `ADMIN` (create/seed/delete), All authenticated (view) | `/api/v1/holidays` | `CalendarPage.tsx` |
| School Activities, Gallery & Promo Studio | **Implemented** | `ADMIN` (full + approve), `TEACHER` (upload), `PARENT` (approved child gallery), Public showcase | `/api/v1/activities` | `ActivitiesPage.tsx`, `VideoGalleryPanel.tsx`, `PromotionStudioPanel.tsx`, `MyChildActivitiesPanel.tsx` |
| Meet the Creator Showcase & CMS | **Implemented** | Public (when visible), `ADMIN` (edit/upload photo/toggle) | `/api/v1/creator` | `MeetTheCreatorSection.tsx`, `CreatorCmsTab.tsx` |
| Weekly / Daily Period Timetable | **Not Implemented** | — | — | Only Exam Scheduling (`ExamSchedule`) exists |
| Separate `PRINCIPAL` RBAC Role | **Not Implemented** | — | — | Principal operates via `ADMIN` account |
| SMS / WhatsApp Push Notifications | **Planned** | — | — | Currently in-app notices + Gmail SMTP OTP + manual SMTP fee dispatch |
| Multi-School Tenant Isolation | **Not Implemented** | — | — | Single-campus DB architecture |

---

## Detailed Module Specifications

### 1. Authentication, Email OTP & Password Recovery
- **Purpose:** Unified JWT + Email OTP authentication for `ADMIN`, `TEACHER`, and `PARENT` accounts.
- **Access & Permissions:** Public login/OTP routes; `GET /auth/me` and `POST /auth/change-password` require active JWT; `/auth/admin/*` routes strictly require `ADMIN`.
- **Main Functionalities:**
  1. **Option A — Password Login:** Registered email + password validated against 120,000-round `PBKDF2-HMAC-SHA256` hash (`verify_password`). Returns HS256 JWT carrying `sub`, `role`, `email`, and `tv` (`token_version`).
  2. **Option B — Email OTP Login:** Sends a cryptographically random 6-digit OTP (`secrets.randbelow`) to active registered users, stores keyed HMAC-SHA256 hash (`purpose="login"`), enforces 5-minute expiry, 60s resend cooldown, 5 attempt lockout (`429`), single-use consumption, and DB-driven role assignment (zero role impersonation).
  3. **Forgot Password Recovery:** 3-step verified flow (`otp/request` `purpose="password_reset"` → `forgot-password/verify-otp` issues single-use `reset_token` → `forgot-password/reset` updates password and increments `user.token_version += 1` so all prior JWTs become `401 Unauthorized`).
  4. **Change Password:** Requires Old Password + New Password + Confirm Password, plus a direct *"Forgot your old password? Reset using Email OTP"* shortcut.
  5. **Admin Policy Controls:** `ADMIN` toggles Email OTP Login / Recovery, configures OTP expiry (1–30m), resend cooldown (15–600s), max verification attempts (1–15), and views `AuthAuditLog` entries without seeing SMTP secrets.
- **Database Entities:** `User`, `EmailOtp`, `AuthSettings`, `AuthAuditLog`.
- **Validation Rules:** Email regex format; passwords ≥ 8 chars with at least 1 letter (`A–Z`/`a–z`), 1 digit (`0–9`), and 1 special character (`PASSWORD_RULE_MESSAGE`); sliding-window IP rate limit (`60/min`).

---

### 2. Campus Hub Analytics Dashboard
- **Purpose:** Role-filtered live operational summary.
- **Permissions (`backend/app/routers/dashboard.py`):**
  - `ADMIN`: Full KPI totals (`total_students`, `collected_fees_inr`, `pending_fees_inr`, `present_today`, `late_today`, `absent_today`, `pending_leaves`, `new_enquiries`), Fee Structure Mix by standard/component, Admissions Funnel, Classroom Pods live occupancy, Live Attendance Gauge, Capacity Matrix.
  - `TEACHER`: Sensitive school-wide financial, enrollment totals, and admissions funnel metrics are **zeroed/hidden** on both backend (`0.0`/`0`) and UI—showing only classroom/attendance/academic operational context.
  - `PARENT`: Scoped exclusively to their linked children's fee totals, paid/due breakdown, and personal logs; school-wide classroom capacity matrix and attendance gauges are hidden and blocked.
- **Database Entities:** `Child`, `Classroom`, `Attendance`, `FeeInvoice`, `AdmissionEnquiry`, `LeaveRequest`.

---

### 3. Admissions & Public Enquiries
- **Purpose:** Capture prospective student leads publicly and convert them cleanly into active students + parent portal accounts.
- **Access:** `POST /api/v1/enquiries` is Public (`HomePage`, `LoginPage`); `GET`/`PATCH` available to `ADMIN`/`TEACHER`; `POST /enquiries/{id}/convert` restricted to `ADMIN`.
- **Processing & Business Logic:** Conversion creates a `PARENT` user account (if email not yet registered) + `Child` profile in one transaction and marks enquiry status `ENROLLED`.
- **Database Entities:** `AdmissionEnquiry`, `User`, `Child`.

---

### 4. Students & Safety Profiles, Classrooms & Staff Directory
- **Purpose:** Manage 9 default standards (**Playgroup, Nursery, LKG, UKG, 1st–5th Std**, scalable to **12th Std**), student medical/allergy safety records, offboarding, and portal user access.
- **Validation Rules:**
  - `authorized_pickup_persons`: Letters and spaces only (`^[A-Za-z ]+$`, e.g., `Mother`, `Father`).
  - `emergency_contact_phone` & user `phone`: Strictly 10 numeric digits (`^\d{10}$`).
  - `emergency_contact_name`: Alphabetic characters, spaces, and periods only.
- **Permissions:**
  - `ADMIN`: Create/delete/archive (`ACTIVE` / `LEFT`) students, manage classrooms & lead teachers, create/disable users (`UsersPage` prevented from self-deactivation).
  - `TEACHER`: View students/classrooms and update safety/classroom fields; cannot delete students or manage user accounts.
  - `PARENT`: `GET /children` returns strictly `Child.parent_id == current_user.id`; `GET /classrooms` returns only classrooms containing their own children.
- **UI Enhancement:** Saving a new student displays a **"Proceed to Fee Payment"** checkbox that redirects straight into the **Fee Ledger** (`FeesPage`).
- **Database Entities:** `Child`, `Classroom`, `User`.

---

### 5. Attendance (Student & Teacher) & Parent Daily Diary
- **Student Attendance (`POST/GET /api/v1/attendance`):** Unique `(child_id, attendance_date)` upsert tracking `PRESENT`, `ABSENT`, `LATE`, check-in/out times, and `dropped_by`/`picked_up_by`. Accessible by `ADMIN`/`TEACHER`; `PARENT` views own children only.
- **Teacher Attendance (`GET/POST /api/v1/teacher-attendance`):** Tracks teaching staff status (`PRESENT`, `LATE`, `HALF_DAY`, `ABSENT`), timestamps, and remarks (`ADMIN` manages; teachers view own status).
- **Parent Daily Diary (`GET/POST /api/v1/daily-logs`):** Logs daily `mood`, `meal_status` (`All`, `Half`, `None`), `meal_notes`, `nap_duration`, `potty_status`, `activities_summary`, `teacher_notes`. Parents read own child entries only.

---

### 6. Fee Management, Branded INR Receipts & Due Reminders
- **Purpose:** Tiered annual + 3-term INR billing structure with Joining Day package handling.
- **Configured Tiers (`backend/app/routers/fees.py` `FEE_TIERS`):**
  - **Pre-Primary (Playgroup–UKG):** Tuition ₹40,000 (Term 1 ₹14,000, Term 2 ₹13,000, Term 3 ₹13,000) + Admission ₹5,000 + Books/Uniform ₹10,000 + Activity ₹3,000.
  - **Primary Junior (1st–2nd Std):** Tuition ₹46,000 (₹16k/₹15k/₹15k) + Adm ₹5,000 + Books ₹11,000 + Activity ₹3,500.
  - **Primary Middle (3rd–4th Std):** Tuition ₹50,000 (₹18k/₹16k/₹16k) + Adm ₹5,000 + Books ₹12,000 + Activity ₹4,000.
  - **Primary Senior (5th Std):** Tuition ₹54,000 (₹18k/₹18k/₹18k) + Adm ₹5,000 + Books ₹12,500 + Activity ₹4,000.
  - **Middle (6th–8th) & High/Senior (9th–12th):** Extensible tiers (`₹60,000` and `₹68,000` annual tuition) ready when classes expand.
- **Functionalities:** 1-click **3-Term Plan Generation** (`POST /fees/generate-plan`), payment method recording (`UPI`, `CARD`, `CASH`, `BANK_TRANSFER`), full invoice edit/delete/re-issue, printable official **PAID Receipt** stamped with school logo & typography, and automated 3-day-advance/due-today/overdue **Fee Reminders** (`FeeReminderLog` `IN_APP`, plus manual SMTP batch dispatch via `POST /fees/reminders/dispatch`).
- **Permissions:** Strictly `ADMIN` and `PARENT` (`TEACHER` receives `403 Forbidden`); `PARENT` scoped solely to own children.

---

### 7. Academic Management, Exams, Marks & Scorecards
- **Academic Setup (`/api/v1/academics`):**
  - **Academic Years:** Create/activate multi-year scopes (default `2026-27`) and promote students between standards (`POST /academics/promote-students`).
  - **Subjects:** Class-wise & year-wise custom subjects, subject codes, `assessment_type` (`GRADE_SKILL` for Kindergarten vs `MARKS` for 1st–5th+ Std), max/passing marks, assigned subject teacher, and 1-click default seeding.
  - **Exam Patterns & Grading Rules:** Configurable patterns (e.g., Unit Test 1/2/3, Quarterly, Half-Yearly, Annual for 1st–5th Std; 9-category activity skill assessments for KG) and percentage grading criteria (`A+` through `Needs Improvement`).
  - **Exam Scheduling / Timetable:** Manual or auto-generated subject exam slots (`exam_date`, `start_time`, `end_time`, invigilator `teacher_id`) with explicit `ADMIN` **Publish Timetable** toggle before Teachers/Parents view. *(Note: Covers Exam Timetables; recurring weekly class timetables are Not Implemented.)*
- **Marks Entry (`/api/v1/academics/marks`):**
  - Teachers enter numeric marks or Kindergarten skill grades for assigned subjects (`PRESENT`, `AB`, `NA`), save as `DRAFT`, or `SUBMIT` for review. Duplicate entries prevented by DB unique constraint; negative/over-max marks rejected.
  - `ADMIN` reviews queue, edits/approves/rejects with audit trail (`entered_by`, `updated_by`, `reviewed_by`).
- **Scorecards (`/api/v1/academics/scorecards`):**
  - Automatic aggregation of totals, subject percentages, overall grade, Pass/Needs-Improvement status, Class Teacher & Principal remarks, and publication lock (`is_published`).
  - School-branded modal & clean print stylesheet (`ScorecardsPanel.tsx` / CSS print view) rendering school name, circular logo, official school stamp, and signature lines for PDF/Print. Parents view published scorecards of their own children only (multi-child selector supported).

---

### 8. Notices, Leave Management, Parent Concerns & Holidays
- **School Announcements (`/api/v1/announcements`):** School-wide (`ALL`) or classroom-specific notices displayed inside an independently scrollable Announcements panel.
- **Leave Requests (`/api/v1/leaves`):** Only `TEACHER` and `PARENT` submit leave requests; `ADMIN` views all requests across campus and **Approves** or **Rejects**; requesters see strictly their own requests and live statuses (`PENDING`, `APPROVED`, `REJECTED`).
- **Parent Concerns (`/api/v1/feedback`):** Parents choose a child, category, and **assigned Teacher**, submit feedback/concerns, and track status (`OPEN`, `IN_REVIEW`, `RESOLVED`) with staff responses. Teachers update assigned/unassigned concerns; `ADMIN` sees all school concerns, responder, and status.
- **Holidays & Calendar (`/api/v1/holidays`):** Shared school holiday calendar (`National`, `Festival`, `School Event`, `Vacation`) with 1-click standard holiday seeding for `ADMIN`.

---

### 9. School Activities Gallery & Promotion Studio
- **Purpose:** Separated **Parent Gallery** (classroom-scoped & school-wide real photos/videos) and **Public Promotion Studio** (AI/illustrative content & 8-template vertical `9:16` / landscape `16:9` promo generator).
- **Workflow:** `TEACHER` or `ADMIN` creates activities (`SchoolActivity`) and uploads multi-file images/videos (`100 MB` Nginx cap, `MEDIA_DIR` storage, auto-generated or sample visuals). Visibility flags (`ADMIN_ONLY`, `PARENTS`, `PUBLIC_PROMO`) + `approval_status` (`PENDING`, `APPROVED`, `REJECTED`) + `is_published` + `is_featured` ensure Parents only see `APPROVED` + `PARENTS`/`PUBLIC_PROMO` items matching their child's classroom or campus-wide events, and Promo items require `ADMIN` approval before public showcase.
- **Note:** Files streamed securely through `GET /api/v1/activities/files/{stored_filename}` using JWT header or query token for `<img>`/`<video>` tags without exposing raw filesystem paths.

---

### 10. Public Website, Homepage CMS & Meet the Creator
- **Public Homepage (`HomePage.tsx`):** Three.js `SpatialHero3D`, floating crystal navbar, animated preschool intro video component (`AnimatedPreschoolVideoPlayer` using scene slides & animated transitions — not a separate backend transcoder), Vision/Mission/About, Why Choose Us 3D-tilt cards, live Classroom cards, Public Activity showcase, Parent Testimonials, inline Enquiry Form, Contact + Google Map embed, and **Meet the Creator** (`MeetTheCreatorSection` with `CreatorUniverse3D`).
- **Homepage & Creator CMS (`HomepageCmsPage.tsx`, `CreatorCmsTab.tsx`):** `ADMIN` edits live school name, tagline, logo path, about copy, admissions open banner toggle, contact phones/email/map, testimonials moderation (`is_sample` vs real verified parent reviews), and **Meet the Creator** visibility, skills JSON, project showcase modules, and optional portrait upload (`POST /api/v1/creator/photo`).

---

## Related Documentation
- [01-PROJECT-OVERVIEW.md](./01-PROJECT-OVERVIEW.md)
- [05-DATABASE-DOCUMENTATION.md](./05-DATABASE-DOCUMENTATION.md)
- [user-guides/ADMIN-USER-GUIDE.md](./user-guides/ADMIN-USER-GUIDE.md)
- [user-guides/TEACHER-USER-GUIDE.md](./user-guides/TEACHER-USER-GUIDE.md)
- [user-guides/PARENT-USER-GUIDE.md](./user-guides/PARENT-USER-GUIDE.md)
