# 06 — Configuration Guide

All runtime configuration is injected from environment variables (see [.env.example](../.env.example)), Pydantic `Settings` ([backend/app/config.py](../backend/app/config.py)), Docker Compose ([docker-compose.yml](../docker-compose.yml)), or in-app Admin configuration screens.

> **Never commit `.env` to Git.** Only `.env.example` (containing placeholder values) is tracked in source control. `.env` is excluded in [.gitignore](../.gitignore).

---

## 1. Environment Variable Reference

### A. PostgreSQL Container Variables
| Variable | Default / Example | Required In Prod | Purpose |
| :--- | :--- | :--- | :--- |
| `POSTGRES_USER` | `playschool_user` | Yes | PostgreSQL superuser/application role name |
| `POSTGRES_PASSWORD` | `change_this_strong_db_pass` | **Yes** | Database password (must match password inside `DATABASE_URL`) |
| `POSTGRES_DB` | `playschool_db` | Yes | Primary schema name |
| `POSTGRES_PORT` | `5432` | Optional | Host port mapping (`5432:5432`) |

### B. Backend API (`playschool-backend`) Variables
| Variable | Default in `config.py` | Required In Prod | Purpose |
| :--- | :--- | :--- | :--- |
| `APP_NAME` | `"Edu Vedha International Play School"` | Optional | Default FastAPI OpenAPI title fallback |
| `DATABASE_URL` | `sqlite:///./playschool.db` | **Yes** | Production value: `postgresql+psycopg://<USER>:<PASS>@postgres:5432/<DB>` |
| `JWT_SECRET_KEY` | `dev-secret-key-change-in-production` | **Yes** | Sign/verify HS256 JWTs & HMAC OTP digests. Generate with `openssl rand -hex 32` |
| `JWT_ALGORITHM` | `HS256` | No | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `720` (12 hrs) | No | Bearer session lifetime |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:5173` | **Yes** | Comma-separated allowed browser origins (`https://<domain>,http://<ip>:3000`) |
| `SEED_ON_STARTUP` | `true` (`false` in `docker-compose.yml`) | **Yes (`false`)** | When `true`, seeds demo users/students on empty DB; keep `false` in production |
| `MEDIA_DIR` | `uploads` | No | Activity photos/videos & creator portrait folder (mapped to `/app/uploads` volume) |
| `PUBLIC_APP_URL` | `""` | Recommended | Public base URL (`https://portal.school.in`) used when resolving relative school logo paths in emails |

### C. Email & Gmail SMTP Variables (Server-Side Only)
| Variable | Example Value | Purpose |
| :--- | :--- | :--- |
| `EMAIL_PROVIDER` | `smtp` | Selects email provider implementation in [email_service.py](../backend/app/services/email_service.py) |
| `SMTP_HOST` | `smtp.gmail.com` | Outgoing SMTP host |
| `SMTP_PORT` | `587` | `587` for STARTTLS (`SMTP_SECURE=false`) or `465` for implicit SSL (`SMTP_SECURE=true`) |
| `SMTP_SECURE` | `false` | `false` = STARTTLS; `true` = `SMTP_SSL` |
| `SMTP_USER` | `schoolalerts@gmail.com` | Gmail / Workspace sender login (never committed or exposed to frontend) |
| `SMTP_PASS` | *(16-char Google App Password)* | Google App Password (requires 2-Step Verification on Google account; fallback alias `SMTP_PASSWORD` also supported) |
| `SMTP_FROM` | `schoolalerts@gmail.com` | Email `From:` header |

### D. Frontend, Caddy TLS & Monitoring Variables
| Variable | Default / Example | Used By | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | `/api/v1` | `frontend/src/api/client.ts` | API prefix proxied by Nginx (`frontend/nginx.conf`) and Vite dev proxy |
| `FRONTEND_PORT` | `3000` | `docker-compose.yml` | Host HTTP port mapped to Nginx container `:80` |
| `APP_DOMAIN` | `3.80.75.215.sslip.io` | `deploy/Caddyfile` | Public domain (custom domain or `<EC2-IP>.sslip.io`) for automatic Let's Encrypt TLS |
| `GRAFANA_ADMIN_USER` | `admin` | `docker-compose.yml` | Grafana login username (`monitoring` profile) |
| `GRAFANA_ADMIN_PASSWORD` | `EduVedhaMonitor123!` | **Change in Prod** | Grafana UI login password |

---

## 2. Environment Separation Recommendations

| Setting | Local Development | Staging | Production |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | `sqlite:///./playschool.db` | Docker `postgres:16-alpine` | Dedicated/Managed PostgreSQL 16 (or monitored `postgres_data`) |
| `SEED_ON_STARTUP` | `true` | `true` or clean | **`false`** (uses `ensure_minimal_admin_and_classrooms`) |
| `JWT_SECRET_KEY` | Dev key | Unique staging hex | Unique 256-bit random hex (`openssl rand -hex 32`) |
| `ENABLE_HTTPS` | `false` (`:5173` / `:3000`) | `true` (`staging.<domain>`) | **`true`** (`portal.<school>.in` or `<IP>.sslip.io`) |
| Demo Login Shortcuts | Not Present | Not Present | **All quick-fill demo presets removed from `LoginPage.tsx`** |
| `SMTP_USER` / `SMTP_PASS` | Unset (skips live email) | Test sandbox / test Gmail | Real school Gmail App Password or dedicated ESP |

---

## 3. In-App Database Configurations (Admin UI)

Unlike server secrets (which stay strictly in `.env`), school branding and OTP rules are stored in PostgreSQL and edited directly by `ADMIN` users:
1. **School Profile & Public Homepage:** Open **Homepage CMS → School Homepage** (`HomepageCmsPage.tsx`) to update school name, short name, tagline, logo path, about/vision/mission/philosophy, admissions toggle, address, phones, email, timings, social links, map URL, and parent testimonials.
2. **Meet the Creator Showcase:** Open **Homepage CMS → Meet the Creator** (`CreatorCmsTab.tsx`) to toggle section visibility, upload/remove creator portrait, or edit skills and contact info.
3. **Email OTP Policy:** Open **Staff & Parents → Email OTP Settings** (`UsersPage.tsx`) to enable/disable Email OTP Login & Forgot-Password recovery, set OTP expiry (1–30 min), resend cooldown (15–600 sec), max verification attempts (1–15), and window limits.

---

## Related Documentation
- [07-SCHOOL-ONBOARDING-GUIDE.md](./07-SCHOOL-ONBOARDING-GUIDE.md)
- [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)
- [deployment/docker/README.md](./deployment/docker/README.md)
