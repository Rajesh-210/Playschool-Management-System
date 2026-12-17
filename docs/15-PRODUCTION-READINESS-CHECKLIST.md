# 15 — Production Readiness Checklist

Complete before handing a deployment over to a school Principal, teachers, or parents. Includes **known production-readiness gaps** observed directly in the current codebase.

---

## 1. Known Codebase Gaps to Address Before Live Client Handover

| Gap Found in Code | Risk Level | Action Required Before Production |
| :--- | :--- | :--- |
| **`ADMIN_DEMO` quick sign-in button still present** in [frontend/src/pages/LoginPage.tsx](../frontend/src/pages/LoginPage.tsx) | **CRITICAL** | Remove `ADMIN_DEMO` & *"Enter as Admin →"* quick-login button before live launch *(Teacher & Parent demos were already removed)*. |
| **Default admin email/password** created if DB starts empty (`admin@eduvedha.edu` / `Password123!`) | **HIGH** | Immediately change Admin password on first login AND/OR update `admin` email to Principal's real address. |
| **Public `/health` & raw `:3000` / `:8000` / `:5432` port bindings** in `docker-compose.yml` | **HIGH** | Keep `5432` and `8000` blocked in EC2 Security Group / UFW (or bind `127.0.0.1:5432:5432`) so direct unencrypted API/DB access is impossible from the Internet. |
| **In-memory IP/OTP rate limiters** (`_login_attempts`, `_otp_resend_history` in `routers/auth.py`) | **MEDIUM** | Safe for single-container deployment; must move to **Redis** if ever scaling horizontally across multiple backend containers. |
| **Activity media stored in local Docker volume** (`media_uploads`) | **MEDIUM** | `scripts/backup-postgres.sh` backs up DB only — add separate `tar` + S3 sync cron for `media_uploads`, or migrate to S3 storage later. |
| **`APP_DOMAIN` default fallback** (`3.80.75.215.sslip.io` in `Caddyfile`) & fallback `SCHOOL_INFO` | **MEDIUM** | Explicitly override `APP_DOMAIN`, `CORS_ORIGINS`, `PUBLIC_APP_URL` in `.env` and update `HomepageCmsPage` + `school.ts` for new schools. |

---

## 2. Pre-Launch Verification Matrix

### Infrastructure & Security
- [ ] `.env` created on host with `chmod 600`, unique `POSTGRES_PASSWORD`, and `openssl rand -hex 32` `JWT_SECRET_KEY`.
- [ ] `.env` is **not** committed to Git (`git status` verified).
- [ ] `SEED_ON_STARTUP=false` in production `.env`.
- [ ] HTTPS active with valid Let's Encrypt padlock (`https://<APP_DOMAIN>`); HTTP redirects to HTTPS.
- [ ] EC2 Security Group / UFW restricts SSH (`22`), Jenkins (`8080`), Prometheus (`9090`), and Grafana (`3001`) to Admin IP only; `5432` & `8000` closed externally.
- [ ] Docker log rotation enabled in `/etc/docker/daemon.json`.

### Email OTP & Authentication
- [ ] Gmail 2-Step Verification enabled & 16-char Google App Password configured in host `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- [ ] Tested Option A (Password login) across `ADMIN`, `TEACHER`, `PARENT`.
- [ ] Tested Option B (Email OTP login) across `ADMIN`, `TEACHER`, `PARENT` — real branded school email received in inbox.
- [ ] Tested Forgot Password OTP recovery without knowing old password + confirmed old sessions become invalid.
- [ ] Verified Admin **Staff & Parents → Email OTP Settings** shows `SMTP Mailer Configured`.

### Academic, Billing & Portal Data Isolation
- [ ] School Name, Logo, Address, Phones, and Map updated under **Homepage CMS**.
- [ ] Classrooms, Academic Year (`2026-27`), Subjects, Exam Patterns, Grading Scale, and Holidays populated.
- [ ] Verified `TEACHER` receives `403` on Fees/Users and sees zero school-wide finance KPIs on Dashboard.
- [ ] Verified `PARENT` sees **only** their own linked children across Diary, Attendance, Fees, Activities, and Scorecards.
- [ ] Printed 1 sample **INR PAID Fee Receipt** and 1 **Official Scorecard PDF** to verify school logo & layout.

### Backups, Monitoring & CI/CD
- [ ] `scripts/backup-postgres.sh` tested manually and uploaded `.sql.gz` verified in S3 bucket.
- [ ] Daily cron scheduled for both PostgreSQL backups AND `media_uploads` volume archive.
- [ ] Verified test restore via `scripts/restore-postgres.sh` on a test DB.
- [ ] `docker compose --profile monitoring up -d` checked; Grafana reachable from Admin IP.
- [ ] Jenkins CI pipeline green (`ruff`, `pytest`, `tsc -b`, `vite build`, Trivy CVE scan).

---

## Related Documentation
- [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)
- [14-MAINTENANCE-AND-MONITORING.md](./14-MAINTENANCE-AND-MONITORING.md)
- [09-TROUBLESHOOTING.md](./09-TROUBLESHOOTING.md)
