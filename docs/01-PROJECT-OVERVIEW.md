# 01 — Project Overview

## 1. Purpose & Vision

The **School Management Application** (reference campus instance: **Edu Vedha International Play School**) is a full-stack web platform purpose-built for preschools and K–5 primary campuses (**Playgroup, Nursery, LKG, UKG, and 1st–5th Standard**, with academic/fee structures extensible up to **12th Standard**).

It brings together:
1. A **Public Spatial-3D School Website** (interactive 3D hero, animated preschool preview player, Vision/Mission/About, classes showcase, approved parent testimonials, approved activity showcase gallery, admission enquiry lead capture, and an optional toggleable **Meet the Creator** technology showcase).
2. Unified **Role-Based Portals** for **Administrators (`ADMIN`)**, **Teachers (`TEACHER`)**, and **Parents (`PARENT`)** under one authentication architecture supporting **Password Login**, **Email OTP Login**, and **Email OTP Password Reset**.
3. End-to-end **Campus Operations**: student admissions & medical safety, daily attendance (students + teaching staff), parent daily diary logs, tiered 3-term INR (`₹`) fee invoicing & branded receipts, academic subjects/exams/marks/scorecards, activity photo/video gallery + Promotion Studio, leave approvals, parent concern resolution, holiday calendar, and fee due reminders.

---

## 2. Target Audience & Stakeholders

| Stakeholder | Database Role | Primary Responsibilities in Platform |
| :--- | :--- | :--- |
| **School Principal / Administrator** | `ADMIN` | Full school governance: staff & parent accounts, admissions conversion, classrooms, students & safety, subjects/exam patterns/schedules, marks approval & result publication, fee plans/receipts, leave approvals, holiday calendar, Homepage CMS, and Email OTP policy settings. *(Note: Principal and Admin share the `ADMIN` role in code.)* |
| **Class / Subject Teacher** | `TEACHER` | Classroom operations: student attendance check-in/out, Parent Daily Diary logging, marks & KG skill assessment entry (Draft/Submit), resolving assigned Parent Concerns, uploading classroom activity photos/videos, submitting teacher leave requests, and viewing exam schedules/holidays. |
| **Parent / Guardian** | `PARENT` | Child-scoped self-service: viewing only their own linked children's attendance, daily diary, INR fee invoices & receipts, published exam timetables & downloadable scorecards, class/school approved activities, submitting leaves/concerns, and managing password / OTP sign-in. |
| **Prospective Families** | Public (Unauthenticated) | Viewing public school website showcase, class offerings, public activity highlights, and submitting **Admission / Campus Visit Enquiries**. |
| **DevOps / Maintainer** | Host / Jenkins Operator | Managing `.env` secrets (DB, JWT, Gmail SMTP), Jenkins CI/CD (`Jenkinsfile`), Docker Compose services, Caddy TLS certificates, Prometheus/Grafana metrics, and PostgreSQL backups (`pg_dump` → S3). |

---

## 3. Core Design Goals

- **Zero Per-Student SaaS Lock-In:** Self-hosted 3-container Docker stack (Frontend Nginx + FastAPI Backend + PostgreSQL 16) runnable on Ubuntu EC2, physical servers, or any Docker-capable cloud.
- **Security by Enforcement:** Role and child-ownership isolation enforced in FastAPI dependencies (`get_current_user`, `require_roles`) and SQLAlchemy queries—never only in React UI visibility.
- **Playful Yet Executive Visual Identity:** Liquid-glass crystal UI (`backdrop-filter`, soft translucent layers, Three.js spatial 3D hero) paired with school-configurable identity in `HomepageConfig` and `SCHOOL_INFO`.
- **Transferable White-Label Architecture:** Single-command clean reset (`app.reset_db`) wipes demo data while keeping one clean `ADMIN` login, the 9 standard classrooms, and the current academic year—ready for any new school client (see [07-SCHOOL-ONBOARDING-GUIDE.md](./07-SCHOOL-ONBOARDING-GUIDE.md)).

---

## 4. Implementation Status Snapshot

| Capability Area | Current Status | Notes |
| :--- | :--- | :--- |
| Password + Email OTP Auth & Recovery | **Implemented** | Supports `ADMIN`, `TEACHER`, `PARENT`; hashed 6-digit OTPs, Gmail SMTP, session `token_version` revocation. |
| Admissions, Student Safety & Offboarding | **Implemented** | Public enquiries → 1-click conversion (`POST /enquiries/{id}/convert`), pickup/emergency validation, `LEFT` status or hard delete. |
| Attendance (Student & Teacher) + Diary | **Implemented** | Daily check-in/out logs, teacher attendance tracking, meal/nap/potty/mood diaries. |
| Tiered 3-Term INR Billing & Receipts | **Implemented** | Standard-specific joining-day + Term 1/2/3 invoices, UPI/Card/Cash recording, printable branded receipts, in-app 3-day reminders. |
| Academics (Subjects, Exams, Marks, Scorecards) | **Implemented** | KG skill-grade vs Primary numeric marks, Teacher Draft→Submit→Admin Review/Publish, printable school-stamped Report Cards. |
| Activities Gallery & Promotion Studio | **Implemented** | Categorized photo/video uploads, `PARENT` child-scoped gallery, 8-template 9:16 & 16:9 promo reel/image generator + Admin approval. |
| Public Spatial-3D Website + Admin CMS | **Implemented** | Dynamic `HomepageConfig`, `ParentTestimonial`, `CreatorProfile` photo upload & portfolio showcase. |
| Weekly / Daily Period Timetable | **Not Implemented** | Only **Exam Scheduling (`ExamSchedule`)** exists; recurring weekly class period timetables are planned. |
| Separate `PRINCIPAL` Role | **Not Implemented** | School Principal operates under the `ADMIN` role (`School Principal` user). |
| Automated Background Cron Notifications | **Partial / Planned** | `FeeReminderLog` supports on-demand dashboard sync + admin `POST /fees/reminders/dispatch` SMTP trigger; no built-in scheduler/SMS/WhatsApp gateway yet. |
| Multi-School Shared Tenant Isolation | **Not Implemented** | Single-school deployment per database (`HomepageConfig`, `AuthSettings`, `CreatorProfile` are singletons). Separate deployment/DB per school recommended. |
| S3 Offloading for Uploaded Media | **Not Implemented** | Activity photos/videos store in Docker volume `media_uploads` (`/app/uploads`). S3 script currently backs up PostgreSQL dumps only. |

---

## Related Documentation
- [02-TECHNOLOGY-STACK.md](./02-TECHNOLOGY-STACK.md)
- [03-FEATURES-AND-FUNCTIONALITY.md](./03-FEATURES-AND-FUNCTIONALITY.md)
- [04-ARCHITECTURE.md](./04-ARCHITECTURE.md)
- [07-SCHOOL-ONBOARDING-GUIDE.md](./07-SCHOOL-ONBOARDING-GUIDE.md)
- [README.md](../README.md)
