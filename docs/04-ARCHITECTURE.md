# 04 — System Architecture

---

## 1. High-Level Container Architecture

In production ([docker-compose.yml](../docker-compose.yml)), the platform runs as **three core Docker containers**, plus optional **HTTPS (`caddy`)** and **Monitoring (`prometheus`, `grafana`)** profiles sharing a private Docker Compose bridge network.

```mermaid
flowchart TB
    Internet["Public Users & School Portals<br/>(Desktop / Mobile Browser)"]
    SMTP["External Mail Relay<br/>Gmail SMTP (:587 STARTTLS / :465 SSL)"]

    subgraph Host["Host Server / AWS EC2 (Docker Engine)"]
        Caddy["caddy:2-alpine<br/>Ports 80 & 443<br/>[profile: https]<br/>Free Let's Encrypt TLS"]
        Frontend["playschool-frontend<br/>nginx:1.27-alpine (:80 -> Host :3000)<br/>React 18 + Three.js + Tailwind SPA"]
        Backend["playschool-backend<br/>python:3.12-slim / Uvicorn (:8000)<br/>FastAPI + SQLAlchemy + Alembic"]
        DB[("playschool-postgres<br/>postgres:16-alpine (:5432)<br/>Volume: postgres_data")]
        Media[("Volume: media_uploads<br/>Mounted at /app/uploads")]
        Prom["prometheus:v2.55.1 (:9090)<br/>[profile: monitoring]"]
        Graf["grafana:11.3.0 (:3001)<br/>[profile: monitoring]"]
    end

    Internet -->|HTTPS :443| Caddy
    Internet -->|HTTP :3000 direct fallback| Frontend
    Caddy -->|reverse_proxy :80| Frontend
    Frontend -->|"/api/* & /health"| Backend
    Backend -->|psycopg3 SQLAlchemy| DB
    Backend -->|Read/Write Photos & Videos| Media
    Backend -->|OTP & Fee Dispatch| SMTP
    Prom -->|Scrapes GET /metrics| Backend
    Graf -->|PromQL Queries| Prom
```

---

## 2. Backend Internal Architecture (`backend/app/`)

```text
backend/app/
├── main.py                # FastAPI app, lifespan (run_migrations + seed/minimal init), CORS, security headers, /health, /metrics, /school-info
├── config.py              # Pydantic Settings loading .env (DATABASE_URL, JWT_*, SMTP_*, CORS_ORIGINS, MEDIA_DIR)
├── database.py            # SQLAlchemy engine & SessionLocal dependency
├── migrate.py             # Programmatic Alembic runner; stamps pre-Alembic DBs cleanly before upgrading to head
├── reset_db.py            # Safe clean-school initializer & reset script (keeps ADMIN + 9 classrooms + current academic year)
├── seed.py                # Idempotent demo seeder (active only when SEED_ON_STARTUP=true)
├── models.py              # 24 SQLAlchemy ORM tables
├── schemas.py             # Pydantic v2 validation & response contracts
├── security.py            # PBKDF2 password hashes, HS256 JWT, CSPRNG OTP + HMAC hashing, reset tokens
├── auth.py                # OAuth2 Bearer resolver, token_version check, require_roles RBAC factory
├── services/
│   └── email_service.py   # Provider-agnostic EmailProvider + Gmail SmtpEmailProvider + branded HTML OTP template
└── routers/               # 20 domain routers mounted under /api/v1
```

### Request Security & Lifecycle Flow
1. **Ingress:** Caddy terminates HTTPS and forwards to Nginx (`frontend:80`). Nginx injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, serves static SPA bundles under `/`, and proxies `/api/*` and `/health` to `backend:8000`.
2. **Middleware:** FastAPI attaches security headers, validates CORS origins against `CORS_ORIGINS`, and collects Prometheus HTTP counters/histograms.
3. **Authentication & RBAC:** Protected routes depend on `get_current_user` (verifying JWT signature, expiry, `User.is_active`, and `payload["tv"] == user.token_version`) and `require_roles(...)`.
4. **Scoped Queries:** `PARENT` endpoints explicitly filter SQLAlchemy queries with `Child.parent_id == current_user.id`; `TEACHER` concern/marks routes scope by assigned classroom/teacher ID.

---

## 3. Authentication & Email OTP Sequence Flow

```mermaid
sequenceDiagram
    actor U as User (Admin / Teacher / Parent)
    participant UI as React LoginPage
    participant API as FastAPI /api/v1/auth
    participant DB as PostgreSQL (users, email_otps, auth_audit_logs)
    participant Mail as SmtpEmailProvider (Gmail SMTP)

    Note over U,Mail: Option B: Email OTP Login / Step 1-2 of Forgot Password
    U->>UI: Enter registered email & click Send OTP
    UI->>API: POST /api/v1/auth/otp/request {email, purpose}
    API->>DB: Check IP + account cooldown (60s uniform across all emails)
    alt Active Registered User Found
        API->>DB: Invalidate prior active OTPs; store HMAC-SHA256(otp) + expiry
        API->>Mail: Send "Your School Account Verification Code" (School Logo & Name)
    end
    API-->>UI: 200 OK Generic Anti-Enumeration Message
    U->>UI: Enter 6-digit OTP
    alt Purpose = login
        UI->>API: POST /api/v1/auth/otp/verify-login {email, otp}
        API->>DB: Verify hash, expiry, <5 attempts, user.is_active; mark OTP used
        API-->>UI: 200 JWT (tv=user.token_version) + User Role Profile
    else Purpose = password_reset
        UI->>API: POST /api/v1/auth/forgot-password/verify-otp {email, otp}
        API->>DB: Mark OTP used; store SHA-256 hash of single-use reset_token
        API-->>UI: 200 {reset_token}
        U->>UI: Submit New + Confirm Password
        UI->>API: POST /api/v1/auth/forgot-password/reset {email, reset_token, new_password}
        API->>DB: Verify reset_token, update password_hash, user.token_version += 1
        API-->>UI: 200 Password Reset (Old Sessions Revoked)
    end
```

---

## 4. Frontend Internal Architecture (`frontend/src/`)

```text
frontend/src/
├── App.tsx                # AuthProvider + HomePage/LoginPage/Layout router
├── context/AuthContext.tsx# JWT state, /auth/me hydration, login(), loginWithOtp(), logout()
├── api/client.ts          # fetch wrapper attaching Bearer token + authenticated media URL helper
├── utils/validation.ts    # Password complexity, 10-digit phone, alphabetic name/pickup validators
├── constants/school.ts    # Static school metadata fallback & Pre-Primary→12th Standard catalog
├── components/            # Shared UI: Layout (topbar + change-pw modal), SpatialHero3D, CreatorUniverse3D,
│                          # ExamSetupPanels, MarksEntryPanel, ScorecardsPanel, VideoGalleryPanel, PromotionStudioPanel
└── pages/                 # HomePage, LoginPage, DashboardPage, AdmissionsPage, StudentsPage, ClassroomsPage,
                           # AcademicsPage, ActivitiesPage, AttendancePage, DailyLogsPage, FeesPage,
                           # AnnouncementsLeavesPage, FeedbackPage, CalendarPage, UsersPage, HomepageCmsPage
```

---

## 5. Multi-Tenant Readiness Assessment

Currently, the application uses a **single-tenant architecture**:
- Configuration tables (`HomepageConfig`, `CreatorProfile`, `AuthSettings`) use fixed singleton primary key `id = 1`.
- Domain tables (`users`, `classrooms`, `children`, `fee_invoices`, etc.) contain **no `school_id` / `tenant_id` foreign key**.
- **Recommended Strategy for Onboarding Additional Schools:** Deploy **one isolated Docker Compose stack + dedicated PostgreSQL volume/database + domain per school** (or dedicated cloud server per school). See [07-SCHOOL-ONBOARDING-GUIDE.md](./07-SCHOOL-ONBOARDING-GUIDE.md) for the full multi-tenancy assessment.

---

## Related Documentation
- [02-TECHNOLOGY-STACK.md](./02-TECHNOLOGY-STACK.md)
- [05-DATABASE-DOCUMENTATION.md](./05-DATABASE-DOCUMENTATION.md)
- [11-DEPLOYMENT-AWS-EC2.md](./11-DEPLOYMENT-AWS-EC2.md)
- [13-DATABASE-SCALING-STRATEGY.md](./13-DATABASE-SCALING-STRATEGY.md)
