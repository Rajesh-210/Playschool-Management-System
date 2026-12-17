# Administrator (`ADMIN`) User Guide

> **Note on Fictional Examples:** All sample names below (**Sunrise Public School**, **Aarav Sharma**, **Rahul Sharma**, **Ananya Sharma**) are **fictional examples** for demonstration. Real deployments use your school's actual records.  
> **Role Scope:** School Principals and Administrators share the `ADMIN` role (`School Principal`) and have complete operational control.

---

## End-to-End Admin Onboarding Flow

```mermaid
flowchart TD
    A["1. Admin Login (Password or Email OTP)"] --> B["2. Update Branding in Homepage CMS"]
    B --> C["3. Configure Academic Year 2026-27"]
    C --> D["4. Create Classrooms (e.g. Nursery - A)"]
    D --> E["5. Create Teacher & Parent Logins"]
    E --> F["6. Register Student & Link Parent"]
    F --> G["7. Check 'Proceed to Fee Payment' -> Generate INR 3-Term Plan & Receipt"]
    G --> H["8. Setup Subjects, Exam Patterns & Publish Timetables / Scorecards"]
```

---

## 1. Logging In & Navigating the Admin Portal
1. Open the portal URL (e.g., `https://portal.sunrisepublicschool.in`) and click **Login** in the top navigation bar.
2. **Option A — Password Login:** Enter your `ADMIN` email + password (`Eye` icon toggles visibility) → click **Sign In**.
3. **Option B — Email OTP Login:** Click the **Email OTP** tab → enter your registered email → click **Send OTP** → enter the 6-digit code from your email inbox (valid 5 minutes) → **Verify OTP & Sign In**.
4. **Campus Hub Overview (`DashboardPage`):** View Total Enrollment, Total Fees Collected vs Due (`₹`), Live Attendance %, Admissions & Leaves count, Fee Structure Mix chart, Admissions Funnel, Classroom Pods live strength, Live Attendance Gauge, and Quick Actions (**Collect Fee**, **Mark Attendance**, **Post Diary**).

---

## 2. Initial School Branding & Public Website (`Homepage CMS`)
1. Open **Homepage CMS** (`ADMIN` only).
2. Configure **School Identity & Contact:**
   - **School Name:** `Sunrise Public School` (or your institution name)
   - **Tagline, About Intro, Vision, Mission, Philosophy**
   - **Address, Phones, Contact Email, School Timings, Google Map URL, Instagram/Justdial Links**
   - **Admissions Open Banner Toggle:** Enable/disable public admission banners & moderate Parent Testimonials (`Verified` vs `Sample Preview`).
3. Click **Save Configuration**. *(Note: To swap the static school crest file `/edu-vedha-logo.png`, replace `frontend/public/edu-vedha-logo.png` before building the frontend image—see [07-SCHOOL-ONBOARDING-GUIDE.md](../07-SCHOOL-ONBOARDING-GUIDE.md).)*
4. **Optional Meet the Creator Tab:** Toggle `is_visible` on/off, upload/remove a portrait, or update showcase text.

---

## 3. Step-by-Step Setup Walkthrough (Fictional Sample: Sunrise Public School)

### Step A: Academic Year Configuration
1. Go to **Academics & Exams → Academic Years**.
2. Create or verify **Academic Year `2026-27`** (`Start: 2026-06-01`, `End: 2027-04-30`), mark **Current & Active**.
3. **Common mistake:** Having two years marked current or forgetting an active year prevents creating subjects and exam patterns.

### Step B: Create Class / Section (`Nursery – Section A`)
*(Note: The `Classroom` model stores sections directly in the classroom name, e.g., `Nursery - Section A`.)*
1. Open **Classrooms → + Add Classroom**.
2. Enter:
   - **Classroom Name:** `Nursery - Section A`
   - **Standard / Program:** `Nursery`
   - **Age Group:** `2.5 – 3.5 yrs`
   - **Seat Capacity:** `18`
   - **Lead Teacher:** *(Assign after creating teacher in Step C, or edit classroom afterward.)*
3. **Expected result:** `Nursery - Section A` appears immediately in Classroom Pods (`0 / 18 seats`).

### Step C: Register Teacher & Parent Accounts (`Staff & Parents`)
1. Open **Staff & Parents → + Add Staff / Parent**.
2. Create **Teacher:**
   - Full Name: `Ananya Sharma` · Email: `ananya.sharma@sunriseschool.example` · Phone: `9876501122` (10 digits) · Role: `TEACHER` · Initial strong password (`>= 8` chars, letter, digit, special char).
3. Create **Parent:**
   - Full Name: `Rahul Sharma` · Email: `rahul.sharma@example.com` · Phone: `9876503344` · Role: `PARENT`.
4. Link `Ananya Sharma` as Lead Teacher under **Classrooms**.
5. **Account Access Control:** Click **Disable / Enable** beside any non-self account to revoke or restore portal login instantly. **Email OTP Settings:** Click **Email OTP Settings** in the banner to toggle OTP login/password reset, adjust expiry/cooldown/max attempts, or audit recent login/OTP events.

### Step D: Register Student & Connect Parent (`Students & Safety`)
1. Go to **Students & Safety → + Admit Student**.
   *(Alternatively, convert an online lead from **Admissions → Enroll Student**, which auto-creates the parent login + student record together!)*
2. Fill Student Details:
   - **First Name:** `Aarav` · **Last Name:** `Sharma`
   - **DOB:** `2023-04-12` · **Gender:** `Male` · **Blood Group:** `B+`
   - **Classroom:** `Nursery - Section A`
   - **Parent Account:** Select `Rahul Sharma`
   - **Authorized Pickup:** `Mother, Father` *(letters & spaces only—numbers/symbols blocked)*
   - **Emergency Contact Name:** `Rahul Sharma` · **Phone:** `9876503344` *(strictly 10 digits)*
   - **Allergies / Medical Notes:** `Peanut mild sensitivity`
3. Select the **"Proceed to Fee Payment"** checkbox after saving to jump directly to **Fee Ledger**.
4. **Student Offboarding:** Use **Mark Left** (`status="LEFT"`) to preserve fee receipts/history, or **Delete** only for duplicate/test mistakes.

---

## 4. Subjects, Exams, Marks & Scorecards (`Academics & Exams`)
1. **Subjects & Teacher Assignment:** Select `2026-27` and `Nursery - Section A` → click **Seed Default Subjects** (or **+ Add Subject** for e.g. `English`, `ENG-NUR`, Max `100` or `GRADE_SKILL`, Teacher: `Ananya Sharma`).
2. **Exam Patterns & Grading Rules:** Add Kindergarten 9-skill assessments (or Unit Test 1/2, Quarterly, Half-Yearly, Annual for 1st–5th Std) and customize percentage grading rules (`A+` through `Needs Improvement`).
3. **Exam Scheduling (Timetable):** Open **Exam Timetable**, choose an exam pattern, click **Auto-Generate Schedule** (or add subject slots manually with date, start/end time, invigilator), then click **Publish Timetable** so Teachers & Parents can see it. *(Weekly daily-period timetables are currently Planned/Not Implemented.)*
4. **Marks Review & Scorecards:** Open **Marks Review** to inspect Teacher-submitted scores (`DRAFT` → `SUBMITTED`), edit/approve/reject entries, add Principal Remarks, and click **Publish Results**. View or click **Print / Save as PDF** on any student Scorecard (displays school logo, stamp, subject marks/skills, grades & remarks).

---

## 5. Fee Management, Branded Receipts & Due Reminders (`Fee Ledger`)
1. Select student (`Aarav Sharma`) and click **Generate Joining + 3-Term Plan** (auto-fills tier amounts from `FEE_TIERS`: e.g. Nursery Tuition ₹40,000 split across Term 1 ₹14k + Adm ₹5k + Books ₹10k + Activity ₹3k = ₹32,000 Joining Day, plus Term 2 ₹13k & Term 3 ₹13k).
2. Click **Mark Paid** (choose `UPI`, `Card`, `Cash`, or `Bank Transfer`) when payment clears; click **Edit** or **Delete** if an invoice was raised in error and regenerate.
3. Click **View / Print Receipt** to print or download the school-logo-stamped **OFFICIAL FEE RECEIPT**.
4. **Upcoming Due Reminders:** Check the **3-Day Fee Reminders** banner or trigger **Sync / Dispatch Reminders** (`POST /api/v1/fees/reminders/dispatch`).

---

## 6. Attendance, Concerns, Leaves, Activities & Maintenance
- **Attendance Monitoring (`Attendance`):** Review Student daily check-in/out logs and mark **Teacher Attendance** (`PRESENT`, `LATE`, `HALF_DAY`, `ABSENT`).
- **Notices & Leaves (`Notices & Leaves`):** Publish school-wide or class notices; **Approve** or **Reject** pending Teacher & Parent leave requests.
- **Parent Concerns (`Parent Concerns`):** View every school concern, which parent raised it, which teacher was assigned, who resolved it, and current status (`OPEN`, `IN_REVIEW`, `RESOLVED`).
- **Activities & Promotion Studio (`School Activities & Gallery`):** Create activities, review/approve Teacher-uploaded classroom photos/videos, publish **Promotion Studio** `9:16`/`16:9` marketing assets, or seed illustrative samples.
- **Backups & Passwords:** Change password anytime via the top-right **Key icon**; coordinate daily S3 `pg_dump` backups via your DevOps schedule ([08-SECURITY-AND-BACKUP.md](../08-SECURITY-AND-BACKUP.md)).

---

## Related Documentation
- [TEACHER-USER-GUIDE.md](./TEACHER-USER-GUIDE.md) · [PARENT-USER-GUIDE.md](./PARENT-USER-GUIDE.md)
- [07-SCHOOL-ONBOARDING-GUIDE.md](../07-SCHOOL-ONBOARDING-GUIDE.md)
