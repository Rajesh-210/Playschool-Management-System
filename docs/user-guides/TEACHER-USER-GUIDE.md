# Teacher (`TEACHER`) User Guide

> **Fictional Walkthrough Example:** Teacher **Ananya Sharma** · Classroom **Nursery – A** · Subject **English** · Students **Aarav Sharma**, **Diya Reddy**, **Vihaan Kumar**.  
> **Role Scope:** Teachers see strictly teaching, student safety, academic, and classroom operations. School-wide revenue/fee totals, admissions conversion, and user management are **restricted** (`403` / hidden).

---

## Teacher Daily Workflow

```mermaid
flowchart LR
    T1["1. Login (Password or Email OTP)"] --> T2["2. Review Dashboard & Allergy Alerts"]
    T2 --> T3["3. Attendance Tab: Mark Present / Absent / Late"]
    T3 --> T4["4. Parent Diary: Log Meals, Nap, Mood & Learning"]
    T4 --> T5["5. Academics: View Exam Timetable & Enter Marks/Skills"]
    T5 --> T6["6. Resolve Assigned Concerns & Upload Class Activities"]
```

---

## 1. Logging In & Dashboard Overview
1. Open the portal Login page. Choose **Password** (your registered email + password) OR **Email OTP** (enter email → **Send OTP** → enter 6-digit email verification code).
2. Forgot your password? Use **Forgot Password** (3-step Email OTP verification) to set a new password without knowing the old one.
3. On **Campus Hub**, you see your classroom pods, allergy safety alerts, pending concerns/leaves relevant to your workflow, and holidays—without financial or admission analytics.

---

## 2. Classrooms, Assigned Subjects & Student Profiles
1. **Classrooms:** Check which classrooms you lead and their enrolled student counts.
2. **Students & Safety:** Open your class roster to inspect student blood groups, **allergy warning banners**, medical notes, authorized pickup guardians, and parent emergency numbers. *(Teachers can update safety notes if needed, but cannot delete students or admit new students.)*
3. **Academics & Exams → Subjects:** View the subjects assigned to you (e.g., `English` for `Nursery – A`).

---

## 3. Marking Student Attendance & Corrections (Fictional Example)
1. Open **Attendance**, choose date (e.g., `2026-12-17`) and classroom **Nursery – A**.
2. Mark each child cleanly:
   - **Aarav Sharma** → `PRESENT` · Check-in `08:50 AM` · Dropped by `Rahul Sharma`
   - **Diya Reddy** → `ABSENT`
   - **Vihaan Kumar** → `PRESENT` · Check-in `09:05 AM` · Dropped by `Mother`
3. Click **Save Attendance**. *(Need to correct an accidental `ABSENT` to `PRESENT` or `LATE` later the same day? Re-select the same student & date and save again—the backend unique `(child_id, attendance_date)` constraint updates the record cleanly!)*
4. **Expected Result:** Updated attendance reflects immediately in **Admin Campus Hub**, the Live Attendance Gauge, and each student's **Parent Portal** (`Attendance` tab).
5. **Teacher Attendance View:** Teachers can view their own recorded staff attendance status on the Attendance page *(only Admin marks staff attendance)*.

---

## 4. Logging Parent Daily Diary (`Parent Diary`)
1. Open **Parent Diary**, pick student (e.g., `Aarav Sharma`) and date.
2. Record **Mood** (`Happy`, `Playful`, `Sleepy`, etc.), **Meal Status** (`All`, `Half`, `None`) + meal notes, **Nap Duration**, **Potty Status**, **Activities Summary** (e.g., *"Phonics sound 'A' tracing & watercolour craft"*), and **Teacher Notes**.
3. Save entry—only that student's parent and Admin see the log.

---

## 5. Exam Timetables, Marks Entry & Scorecards (`Academics & Exams`)
1. **Exam Timetable:** Open **Exam Timetable** to view published examination dates, start/end times, and invigilation slots for your classes. *(Teachers cannot alter exam patterns, max marks, or grading rules.)*
2. **Marks Entry (`MarksEntryPanel`):**
   - Select Academic Year (`2026-27`), Class (`Nursery – A`), Assigned Subject (`English`), and Examination (`Quarterly Assessment`).
   - For **1st–5th Std**: Enter numeric marks (`0` up to subject `max_marks`; negative or excessive values are blocked) or toggle `AB` (Absent) / `NA`.
   - For **Playgroup–UKG**: Choose Kindergarten skill grade (`Excellent`, `Very Good`, `Good`, `Needs Improvement`) + skill breakdown & teacher remarks.
   - Click **Save Draft** while still grading, then click **Submit for Approval** when ready for Principal/Admin review. Once submitted/approved, edits follow Admin review rules.
3. **Student Performance & Scorecards:** View class result summaries and add **Class Teacher Remarks** before Admin publishes final PDF scorecards.

---

## 6. Class Activities, Concerns, Leaves & Profile
- **School Activities & Gallery:** Select an approved/active school event or create one for your class, and upload classroom photos or MP4 videos (`<= 100 MB`). Uploaded items remain pending until Admin publishes/approves them for parents.
- **Parent Concerns (`Parent Concerns`):** Open concerns assigned specifically to you (`Ananya Sharma`) or unassigned class concerns, move status from `OPEN` → `IN_REVIEW` → `RESOLVED`, and write helpful parent follow-up notes.
- **Notices & Leaves:** Read campus announcements inside the scrollable Announcements card, and submit your own **Teacher Leave Request** (`start_date`, `end_date`, `reason`), tracking live `PENDING` / `APPROVED` / `REJECTED` updates.
- **Holidays & Calendar:** Check upcoming national/festival holidays.
- **Change / Forgot Password:** Click the **Key icon** in the header to change your password using your old password, or click **"Forgot your old password? Reset using Email OTP"** to reset via email OTP.

---

## Common Mistakes to Avoid
- Forgetting to click **Submit for Approval** after saving marks as **Draft** (Admin cannot publish Draft scores).
- Leaving a student out during daily attendance—only marked children count in Live Attendance totals.

---

## Related Documentation
- [ADMIN-USER-GUIDE.md](./ADMIN-USER-GUIDE.md) · [PARENT-USER-GUIDE.md](./PARENT-USER-GUIDE.md)
