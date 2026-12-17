# 08 — Security, Privacy & Backup Guide

---

## 1. Application & Authentication Security Controls (Implemented)

| Control | Implementation Details in Repository |
| :--- | :--- |
| **Password Hashing** | `120,000`-iteration `PBKDF2-HMAC-SHA256` with per-user 16-byte random salt ([security.py](../backend/app/security.py#L16-L34)). Constant-time comparison via `hmac.compare_digest`. |
| **Password Policy** | Minimum 8 characters + at least 1 letter + 1 digit + 1 special character enforced identically on backend Pydantic validators and frontend forms (`PasswordCriteriaBox`). |
| **Stateless JWT + Session Revocation** | HS256 JWT (`PyJWT`) carrying `sub`, `role`, `email`, and `tv` (`token_version`). Email OTP Password Reset increments `user.token_version += 1`, immediately invalidating prior sessions with `401 Unauthorized`. |
| **Email OTP Hardening** | CSPRNG 6-digit codes (`secrets.randbelow`), HMAC-SHA256 digest storage only (`email_otps.otp_hash`), `login` vs `password_reset` purpose lock, 5-minute TTL, 60-second uniform anti-enumeration resend cooldown, 5-attempt lockout (`429`), single-use consumption, and server-issued single-use `reset_token`. |
| **RBAC & Parent Isolation** | `require_roles(...)` enforces strict endpoint access; `PARENT` queries explicitly filter `Child.parent_id == current_user.id`; `TEACHER` dashboard zeroes school-wide finance/enrollment analytics. |
| **HTTP Security Headers** | FastAPI middleware ([main.py](../backend/app/main.py#L69-L76)) and Nginx ([nginx.conf](../frontend/nginx.conf#L13-L15)) inject `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin`. |
| **Rate Limiting & Audit Logging** | Sliding-window IP throttles on `/auth/login`, `/auth/otp/request`, `/auth/otp/verify-login`, and `/auth/forgot-password/verify-otp`; `AuthAuditLog` records non-sensitive security outcomes (zero OTPs or passwords logged). |
| **Media Upload Guardrails** | Nginx caps body size (`100M`); `activities.py` sanitizes filenames via UUID prefixes and serves media through authenticated/streamed `/api/v1/activities/files/{stored_filename}` rather than exposing raw directories. |

---

## 2. Infrastructure, Host & Database Hardening

### A. HTTPS / TLS Everywhere
- Always deploy behind **Caddy HTTPS** (`docker compose --profile https up -d`) or a TLS-terminating Nginx/ALB. Never serve parent passwords or JWT bearer tokens over plain HTTP (`:3000`) on public networks.

### B. Firewall & Network Isolation (`ufw` / AWS Security Groups)
- **Publicly Open Only:** `80/tcp` (HTTP→HTTPS redirect), `443/tcp` (HTTPS).
- **Restrict to Admin/Office IP Only:** `22/tcp` (SSH), `8080/tcp` (Jenkins), `9090/tcp` (Prometheus), `3001/tcp` (Grafana).
- **Keep Private (Do NOT expose on `0.0.0.0/0` in production):** `5432/tcp` (PostgreSQL) and `8000/tcp` (raw FastAPI backend bypass). In production, remove/bind `127.0.0.1:5432:5432` and `127.0.0.1:8000:8000` in `docker-compose.yml` or block via Security Group!

### C. SSH & Ubuntu Host Security
```bash
# Disable root login and password SSH authentication in /etc/ssh/sshd_config:
PermitRootLogin no
PasswordAuthentication no
# Reload SSH safely after confirming SSH key login works:
sudo systemctl reload ssh
# Enable unattended security upgrades:
sudo apt-get install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades
```

### D. Secret File & Docker Security
- Set strict file permissions on `.env`:
  ```bash
  chown jenkins:jenkins /var/lib/jenkins/workspace/School-CI-CD/.env
  chmod 600 /var/lib/jenkins/workspace/School-CI-CD/.env
  ```
- Rotate `JWT_SECRET_KEY` and `POSTGRES_PASSWORD` before going live (never leave `.env.example` defaults).
- Backend container executes as non-root `appuser` ([backend/Dockerfile](../backend/Dockerfile#L18-L22)); Trivy scans `HIGH`/`CRITICAL` CVEs on every Jenkins build.

---

## 3. Child & Parent Data Privacy Rules
- Only collect necessary child health/safety data (`blood_group`, `allergies`, `emergency_contact_phone`, `authorized_pickup_persons`).
- Never expose `/api/v1/fees`, `/api/v1/users`, or other children's records to unauthorized roles.
- Never paste student/parent PII into public logs, GitHub commits, or support screenshots.
- When leaving students depart, prefer **Mark Left** (`status="LEFT"`) when financial receipts must be retained for audit compliance, or **Delete** to remove test/erroneous profiles cleanly.

---

## 4. Backup, Media Archive & Log Rotation

### Automated Daily PostgreSQL Backup ([scripts/backup-postgres.sh](../scripts/backup-postgres.sh))
1. Prepare local directory & script permissions on EC2:
   ```bash
   sudo mkdir -p /var/backups/playschool && sudo chown "$USER:$USER" /var/backups/playschool
   sudo chmod +x scripts/backup-postgres.sh scripts/restore-postgres.sh
   ```
2. Run [scripts/backup-postgres.sh](../scripts/backup-postgres.sh) (`pg_dump --clean --if-exists | gzip` → `/var/backups/playschool/playschool_YYYYMMDD_HHMMSS.sql.gz` + encrypted `--sse AES256` upload to `s3://$S3_BACKUP_BUCKET/playschool-backups/`, pruning local snapshots older than `RETENTION_DAYS`, default `7`).
3. Download a snapshot to your local workstation anytime with `scp` or automate daily backups via `sudo crontab -e`.
4. Full step-by-step manual, S3 IAM Role, laptop `scp`, media volume archive, and restore instructions: **[deployment/backup-restore/README.md](./deployment/backup-restore/README.md)**.

**Schedule daily at 02:00 AM UTC (`sudo crontab -e`):**
```cron
0 2 * * * S3_BACKUP_BUCKET=school-db-backups /var/lib/jenkins/workspace/<YOUR_JOB_FOLDER>/scripts/backup-postgres.sh >> /var/log/playschool-backup.log 2>&1
```

### Don't Forget `media_uploads` Volume Backups!
`backup-postgres.sh` backs up the **PostgreSQL database only**. Uploaded student/activity photos and videos live in Docker volume `playschool_media_uploads` (mounted at `/app/uploads`). Back them up regularly too:
```bash
docker run --rm -v playschool_media_uploads:/data:ro -v /var/backups/playschool:/backup alpine \
  tar czf /backup/media_$(date -u +%Y%m%d).tar.gz -C /data .
aws s3 sync /var/backups/playschool/ s3://$S3_BACKUP_BUCKET/archives/ --sse AES256
```

### Docker Log Rotation (`/etc/docker/daemon.json`)
Prevent container stdout logs from filling EC2 SSDs:
```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "25m",
    "max-file": "5"
  }
}
```
Restart Docker after configuring (`sudo systemctl restart docker`).

---

## Related Documentation
- [06-CONFIGURATION-GUIDE.md](./06-CONFIGURATION-GUIDE.md)
- [13-DATABASE-SCALING-STRATEGY.md](./13-DATABASE-SCALING-STRATEGY.md)
- [deployment/backup-restore/README.md](./deployment/backup-restore/README.md)
- [15-PRODUCTION-READINESS-CHECKLIST.md](./15-PRODUCTION-READINESS-CHECKLIST.md)
