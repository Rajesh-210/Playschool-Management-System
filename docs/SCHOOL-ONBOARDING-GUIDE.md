# School Onboarding & White-Label Customization Guide

Use this guide whenever you want to **pitch, customize, and deploy** this Playschool Management System for a **new play school client**.

---

## 1. How to Explain This Project to a Play School Owner / Principal

When presenting to a school, focus on **5 practical benefits** (avoid technical jargon like Docker or FastAPI):

1. **Parent Delight ("Daily Parent Diary"):** Teachers log meals, naps, potty updates, mood, and classroom activities in 30 seconds; parents see a storybook update on their phone anytime.
2. **Child Safety First:** Allergies appear as red alerts across profiles and diaries, alongside emergency contacts and authorized pickup guardian names.
3. **Zero Paperwork for INR Fees & Receipts:** Generate monthly tuition/meal/transport invoices in seconds, track Paid vs Pending/Overdue fees, and print official school-branded **PAID** receipts.
4. **Online Admissions Pipeline:** Prospective parents can submit a **Book a Campus Visit** request online, and the Principal can enroll the child and create the parent's portal login in **1 click**.
5. **Private, Branded & No Per-Student SaaS Fee:** The school gets their own logo, campus address, phone numbers, HTTPS web link, and full ownership of their student database with automated cloud backups.

---

## 2. Client Intake Checklist (What to Collect From the School First)

Before editing code or deploying for a new school, collect all items below in a single onboarding form or email:

### A. Brand & Campus Identity
- [ ] **Official School Name** (full name + short name)
- [ ] **School Motto / Tagline**
- [ ] **High-Resolution School Logo** (square or circular PNG/JPG; transparent background preferred)
- [ ] **Optional Background Photo** (bright classroom or campus photo, 16:9 landscape)
- [ ] **Full Campus Address** (street, locality, city, PIN code, state)
- [ ] **Contact Phone Numbers** (1–2 front-desk / admissions numbers)
- [ ] **Social & Directory Links** (Instagram handle/URL, Justdial / Google Maps rating & link, existing website if any)

### B. Academic Programs, Classrooms & Fees
- [ ] **List of Programs / Batches** (e.g., Playgroup, Nursery, LKG, UKG, Daycare)
- [ ] **Classroom Names, Age Groups & Capacities** (e.g., *Sunshine Room — Playgroup — 1.8–2.5 yrs — 15 seats*)
- [ ] **Monthly / Term Fee Structure in INR (`₹`)** (Tuition + Meals/Transport per program)

### C. Initial Users & Data
- [ ] **Principal / Admin Name & Official Email** (to create the master `ADMIN` login)
- [ ] **Teachers List** (Full Name, Email, Phone, assigned classroom)
- [ ] **Existing Students & Parents** (Excel/CSV with Child Name, DOB, Gender, Blood Group, Allergies, Emergency Contact, Authorized Pickup Persons, Parent Name, Parent Email, Parent Phone)

### D. Hosting & Domain Choices
- [ ] **Preferred Web Address:** Custom domain (e.g., `portal.sunshineplayschool.in`) OR free `sslip.io` address (`<EC2-IP>.sslip.io`)
- [ ] **AWS Account / S3 Backup Bucket Name** (for automated daily database backups)

---

## 3. Exact Code & Config Changes Required for Each New School

Once you collect the school's details above, update **only these files**:

### Step 1: Replace Logo & Backdrop Assets
| File | What to Change |
| :--- | :--- |
| [frontend/public/edu-vedha-logo.png](../frontend/public/edu-vedha-logo.png) | Replace with the new school's logo image (keep filename or update `logoUrl` in `school.ts` and `index.html`). |
| [frontend/public/edu-vedha-bg.jpg](../frontend/public/edu-vedha-bg.jpg) | *(Optional)* Replace with the new school's classroom/campus photo. |
| [frontend/index.html](../frontend/index.html) | Update `<title>...</title>` with the new school's name. |

### Step 2: Update Frontend School Constants
Open [frontend/src/constants/school.ts](../frontend/src/constants/school.ts) and update `SCHOOL_INFO`:
- `name`, `shortName`, `tagline`
- `address`, `shortAddress`
- `phones`
- `instagramUrl`, `instagramHandle`, `justdialUrl`, `rating`
- `programs` (e.g., `["Playgroup", "Nursery", "LKG", "UKG"]`)

### Step 3: Update Backend Metadata & Seed Data
| File | What to Change |
| :--- | :--- |
| [backend/app/config.py](../backend/app/config.py) | Change `app_name` to the new school's name. |
| [backend/app/main.py](../backend/app/main.py) | Update `get_school_info()` return dictionary (`name`, `tagline`, `address`, `phones`, `instagram_url`, `justdial_url`, `rating`, `programs`). |
| [backend/app/routers/announcements.py](../backend/app/routers/announcements.py) | Update fallback `author_name` (`"Edu Vedha Staff"` → new school staff name). |
| [backend/app/seed.py](../backend/app/seed.py) | Replace demo users, classrooms, sample students, and sample announcements with the new school's real Principal, Teachers, Classrooms, and initial data (or set `SEED_ON_STARTUP=false` after creating the first real `ADMIN` user). |
| [backend/tests/test_api.py](../backend/tests/test_api.py) | If you changed the seeded admin/teacher emails in `seed.py`, update those login emails in `test_api.py` so Jenkins CI tests pass. |

### Step 4: Remove Demo Quick-Fill Helper Before Live Handover (Important!)
In [frontend/src/pages/LoginPage.tsx](../frontend/src/pages/LoginPage.tsx):
- For real school production use, remove `ROLE_TABS` preset passwords and the *"Enter as Admin/Teacher/Parent →"* quick-fill button so strangers cannot sign in with demo credentials! Keep only the clean Email + Password form + **Book a Campus Visit**.

### Step 5: Configure Environment, Domain & Backups
| File | What to Change |
| :--- | :--- |
| `.env` (on EC2) | Set unique `POSTGRES_PASSWORD`, `DATABASE_URL`, `JWT_SECRET_KEY` (`openssl rand -hex 32`), `APP_DOMAIN`, `CORS_ORIGINS`, and `GRAFANA_ADMIN_PASSWORD`. |
| [deploy/Caddyfile](../deploy/Caddyfile) | Automatically uses `APP_DOMAIN` from `.env` (if the school provides a custom domain, point their DNS `A` record to the EC2 IP and set `APP_DOMAIN=portal.theirschool.com`). |
| [docker-compose.yml](../docker-compose.yml) | If hosting multiple schools on different servers, no change needed; if hosting multiple schools on one server, give each deployment unique container names and ports. |

---

## 4. Pre-Handover Go-Live Checklist
- [ ] All demo passwords (`Password123!`) changed or demo quick-fill removed from `LoginPage.tsx`
- [ ] HTTPS active (`https://<domain>`) with green padlock verified
- [ ] Admin tested creating 1 student, marking attendance, posting 1 diary log, and printing 1 INR fee receipt
- [ ] Daily S3 backup cron tested and verified in AWS S3 bucket
- [ ] Principal handed their admin email, initial password, and instructions to change password via the sidebar **Password** button
