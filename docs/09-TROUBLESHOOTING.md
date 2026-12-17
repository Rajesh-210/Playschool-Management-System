# 09 — Troubleshooting Guide

Real-world failure scenarios observed or applicable to this repository, ordered from startup to CI/CD, Email OTP, and HTTPS.

---

## 1. Backend Container Fails Startup: `alembic_version` `value too long for type character varying(32)`
**Symptom:** Backend exits in a loop; `playschool-postgres` logs `ERROR: value too long for type character varying(32)` on `UPDATE alembic_version SET version_num=...`.  
**Cause:** Alembic's default `alembic_version.version_num` column is `VARCHAR(32)`. Any migration `revision` ID longer than 32 characters fails on PostgreSQL.  
**Prevention / Fix:** Always keep new Alembic `revision` strings **≤ 32 characters** (e.g., `0015_email_otp_auth` is 19 chars). If a bad long revision was stamped, widen the column once or shorten the revision ID before upgrading.

---

## 2. Nginx Returns `502 Bad Gateway` / `Connection refused` on `/health`
**Symptom:** `playschool-frontend` logs `(111: Connection refused)` or `(113: Host is unreachable)` connecting to `backend:8000` right after deploy.  
**Cause:** Either `playschool-backend` is still running Alembic migrations on startup, or crashed during boot (check `docker logs playschool-backend --tail 80`).  
**Fix:**
```bash
docker ps -a
docker logs playschool-backend --tail 80
docker logs playschool-postgres --tail 40
```
Ensure `DATABASE_URL` password inside `.env` matches `POSTGRES_PASSWORD`.

---

## 3. Jenkins Shows `[ Error writing .env: Permission denied ]`
**Symptom:** Editing `.env` on EC2 with `nano .env` as `ubuntu` fails on save.  
**Cause:** Jenkins runs under user `jenkins` and owns `/var/lib/jenkins/workspace/<job>/.env`.  
**Fix:** Edit as the `jenkins` user:
```bash
sudo -u jenkins nano /var/lib/jenkins/workspace/School-CI-CD/.env
```
If previously edited with `sudo`, restore ownership:
```bash
sudo chown jenkins:jenkins /var/lib/jenkins/workspace/School-CI-CD/.env
sudo chmod 600 /var/lib/jenkins/workspace/School-CI-CD/.env
```

---

## 4. Email OTP Fails to Deliver via Gmail SMTP
**Symptom:** OTP endpoint returns `503` (`Failed to deliver verification email via SMTP`) or shows `SMTP Env Vars Not Set Yet` in Admin **Email OTP Settings**.  
**Checklist:**
1. Verify `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false` (or `465` + `true`).
2. Verify `SMTP_PASS` is a **16-character Google App Password** (not your normal Gmail login password; 2-Step Verification must be enabled on the Google account).
3. Verify variables are in **`.env`**, NOT only `.env.example` (remember `Jenkinsfile` skips copying `.env.example` once `.env` exists).
4. Recreate backend container so Compose loads updated `.env`:
   ```bash
   docker compose --profile https up -d backend
   ```
5. Verify outbound port `587` is permitted in EC2 Outbound Security Group rules (default AWS outbound allows all).

---

## 5. `429 Too Many Requests` During OTP Testing
**Symptom:** Clicking **Send OTP** twice quickly shows `"Please wait Xs before requesting another verification code."` or entering wrong OTPs shows `"Maximum verification attempts exceeded"`.  
**Cause:** Intentional brute-force & anti-enumeration protections (`60s` resend cooldown, `5` verify attempts per OTP, `5` resends per 15-minute window, `60/min` IP throttle).  
**Fix:** Wait for the cooldown timer shown on screen, or have Admin adjust temporary test values under **Staff & Parents → Email OTP Settings**.

---

## 6. HTTPS `https://<IP>.sslip.io` Fails to Load or Certificate Fails
**Symptom:** HTTP `:3000` works, but `https://<EC2-IP>.sslip.io` hangs or fails TLS handshake.  
**Fix:**
1. Confirm AWS EC2 Security Group allows **inbound `80/tcp` and `443/tcp` from `0.0.0.0/0`** (Let's Encrypt HTTP-01 challenge requires port 80 open!).
2. Confirm `APP_DOMAIN` and `CORS_ORIGINS` in `.env` match your exact EC2 public IP (e.g., if you relaunched EC2 with a new IP, update `.env` and restart Caddy + backend):
   ```bash
   docker compose --profile https up -d caddy backend
   docker logs playschool-caddy --tail 50
   ```

---

## 7. Stale Demo Data Appears on Live Server
**Symptom:** After deploying, old seeded users/students still exist in PostgreSQL.  
**Cause:** `postgres_data` Docker volume persists across container rebuilds by design! `SEED_ON_STARTUP` only runs when `users` table is empty, and existing volumes retain earlier rows.  
**Fix:** To reset cleanly to 1 Admin + 9 Classrooms + 2026-27 Academic Year (destructive to demo rows):
- In Jenkins **Build with Parameters**, check `RESET_CLEAN_DB=true` for a single build, OR run:
  ```bash
  docker exec playschool-backend python -m app.reset_db
  ```

---

## 8. CORS Error in Browser Console (`Access-Control-Allow-Origin`)
**Symptom:** Frontend loads, but API calls fail with CORS block when accessed via a new IP/domain.  
**Fix:** Add the exact scheme + hostname (+ port if non-standard) to `CORS_ORIGINS` in `.env` (no trailing slash!), then restart `backend`:
```env
CORS_ORIGINS=http://localhost:3000,http://localhost:5173,https://3.95.174.91.sslip.io,http://3.95.174.91:3000
```
```bash
docker compose up -d backend
```

---

## Related Documentation
- [06-CONFIGURATION-GUIDE.md](./06-CONFIGURATION-GUIDE.md)
- [14-MAINTENANCE-AND-MONITORING.md](./14-MAINTENANCE-AND-MONITORING.md)
- [15-PRODUCTION-READINESS-CHECKLIST.md](./15-PRODUCTION-READINESS-CHECKLIST.md)
