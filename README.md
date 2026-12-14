# Edu Vedha International Play School — Management System

> *"Inspiring Minds, Shaping the Future"*  
> **Campus:** Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana  
> **Contact:** `+91 9666464601`, `+91 9666464689` · **Instagram:** [@edu_vedha](https://www.instagram.com/edu_vedha/) · **Live Portal:** `https://3.80.75.215.sslip.io`

---

## 1. Project Overview & UI Theme

A production-ready, fullstack **Playschool Management System** designed specifically for early-childhood campuses (**Playgroup, Nursery, LKG, UKG**).

### Visual Theme: Realistic 3D Royal-Blue & Montessori Glassmorphism
- **Atmosphere:** Sunlit Montessori classroom backdrop (`frontend/public/edu-vedha-bg.jpg`) layered under multi-depth frosted glass panels (`backdrop-filter: blur(...)`) with specular top-rim highlights and soft 3D elevation shadows.
- **Brand Identity:** Deep **Royal-Blue 3D Frosted Sidebar** anchored to the circular **Edu Vedha International Play School** crest (`frontend/public/edu-vedha-logo.png`), paired with **smoky radial-donut KPI cards** and **color-tinted 3D Classroom Pods** (Amber for Playgroup, Sky Blue for Nursery, Lavender for LKG, Mint Emerald for UKG).
- **Real-World School Focus:** Child allergy safety alerts, authorized pickup tracking, parent-friendly storybook daily activity diaries, INR (`₹`) fee invoicing with printable `PAID` receipts, and public admission lead capture.

---

## 2. How We Built It — Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons | Role-based 3D Glassmorphic SPA, radial SVG charts, printable INR fee receipts |
| **Web Proxy** | Nginx 1.27 Alpine | Serves static React bundle, gzip compression, security headers, proxies `/api/*` & `/health` to backend |
| **Backend API** | Python 3.12, FastAPI, Pydantic v2 | REST API (`/api/v1/*`), automatic Swagger UI (`/docs`), login rate-limiting, security headers |
| **ORM & Migrations** | SQLAlchemy 2.1, Alembic | Relational models & safe schema migrations (`alembic_version` auto-stamping on legacy DBs) |
| **Authentication** | PBKDF2-HMAC-SHA256 + PyJWT (HS256) | Stateless JWT role-based access control (`ADMIN`, `TEACHER`, `PARENT`) + password change |
| **Database** | PostgreSQL 16 Alpine (SQLite fallback for local tests) | Persistent storage via Docker volume `postgres_data` |
| **HTTPS / TLS** | Caddy 2 + Let's Encrypt + `sslip.io` | Automatic free HTTPS certificates on ports `80` / `443` |
| **CI/CD & Quality** | Jenkins (`Jenkinsfile`), Ruff, Pytest, Trivy | Automated lint, 7 API integration tests, frontend build, CVE image scan, local/EC2 deploy |
| **Observability & Backup** | Prometheus, Grafana, AWS S3 (`backup-postgres.sh`) | `/metrics` scraping, pre-provisioned API dashboard, encrypted daily S3 database snapshots |

---

## 3. System Architecture & Deployment Flow (Pictorial)

### A. Container & Network Architecture
```mermaid
flowchart LR
    User["Browser (Admin / Teacher / Parent)<br/>https://3.80.75.215.sslip.io"] -->|Port 443 / 80 HTTPS| Caddy["Caddy 2 Container<br/>Auto Let's Encrypt TLS"]
    Caddy -->|HTTP :80| Frontend["Frontend Container<br/>Nginx + React 3D Glass UI"]
    Frontend -->|/api/* & /health| Backend["Backend Container<br/>FastAPI (Non-root appuser :8000)"]
    Backend -->|SQLAlchemy + Alembic| DB[("PostgreSQL 16<br/>postgres_data volume :5432")]
    Prom["Prometheus (:9090)<br/>[monitoring profile]"] -->|Scrapes /metrics| Backend
    Grafana["Grafana (:3001)<br/>[monitoring profile]"] --> Prom
```

### B. Jenkins CI/CD Pipeline Flow
```mermaid
flowchart LR
    Push["Git Push to main"] --> Checkout["1. Checkout SCM"]
    Checkout --> Validate["2. Validate<br/>docker compose config -q"]
    Validate --> BackendCI["3. Build Backend Image<br/>ruff check + pytest (7/7)"]
    BackendCI --> FrontendCI["4. Build Frontend Image<br/>tsc -b + vite build"]
    FrontendCI --> Trivy["5. Trivy Security Scan<br/>HIGH/CRITICAL (--ignore-unfixed)"]
    Trivy --> Deploy["6. Deploy on EC2<br/>docker compose --profile https up -d"]
    Deploy --> Health["7. Verify /health<br/>curl http://localhost:3000/health"]
```

---

## 4. Step-by-Step Deployment Guide (AWS EC2 + Docker + Jenkins)

### Step 1: Prepare AWS EC2 Instance
1. Launch an Ubuntu 24.04 LTS EC2 instance (`t3.small` or `t2.micro` with 2 GB swap recommended).
2. Open **EC2 Security Group** inbound ports:
   - `22` (SSH) — Your IP
   - `80` & `443` (HTTP/HTTPS) — `0.0.0.0/0` (for Caddy HTTPS)
   - `8080` (Jenkins UI / GitHub Webhook) — Your IP / GitHub
   - `3000` (Optional direct HTTP fallback), `9090` / `3001` (Optional Prometheus / Grafana)
3. Install Docker & Jenkins on the EC2 instance and allow Jenkins to run Docker:
   ```bash
   sudo apt-get update && sudo apt-get install -y git docker.io docker-compose-v2 fontconfig openjdk-17-jre
   sudo usermod -aG docker ubuntu
   sudo usermod -aG docker jenkins
   sudo systemctl enable --now docker jenkins
   sudo systemctl restart jenkins
   ```

### Step 2: Configure Jenkins Pipeline
1. Open `http://<EC2-PUBLIC-IP>:8080` and create a **Pipeline** job.
2. Under **Pipeline → Definition**, select **Pipeline script from SCM → Git**.
3. Set Repository URL to your Git repo, Branch to `*/main`, and Script Path to `Jenkinsfile`.
4. *(Optional)* Enable **GitHub hook trigger for GITScm polling** and configure a GitHub webhook at `http://<EC2-PUBLIC-IP>:8080/github-webhook/`.
5. Click **Build with Parameters**:
   - `DEPLOY_TARGET`: `local` (since Docker + Jenkins are on the same EC2 instance)
   - `ENABLE_HTTPS`: checked (`true`)
   - `RUN_SECURITY_SCAN`: checked (`true`)

### Step 3: Configure Production Secrets (`.env`)
In the Jenkins workspace (or `/opt/playschool-management-system/.env` for remote SSH deploys), copy `.env.example` to `.env` and update:
- `POSTGRES_PASSWORD`: strong unique DB password (also update inside `DATABASE_URL`)
- `JWT_SECRET_KEY`: generate with `openssl rand -hex 32`
- `APP_DOMAIN`: `3.80.75.215.sslip.io` (or your custom domain)
- `CORS_ORIGINS`: `https://3.80.75.215.sslip.io`

### Step 4: Optional Monitoring & S3 Backups
- **Start Prometheus & Grafana:** `docker compose --profile monitoring up -d` (see [docs/PRODUCTION-OPS.md](./docs/PRODUCTION-OPS.md))
- **Daily S3 PostgreSQL Backups:** Schedule [scripts/backup-postgres.sh](./scripts/backup-postgres.sh) via `cron` with an EC2 IAM Role attached.

### Local Development (Without Docker)
- **Backend:** `cd backend && python -m venv .venv && .\.venv\Scripts\activate && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000` (falls back to SQLite `playschool.db` automatically)
- **Frontend:** `cd frontend && npm install && npm run dev` (opens `http://localhost:5173`, proxying `/api` to `:8000`)
- **Tests & Lint:** `cd backend && ruff check app tests && pytest -v`

---

## 5. How to Use This Project — Role-Based Operations & Pictorial Flows

### Demo / Starter Login Credentials (Default Password: `Password123!`)
| Role | Name | Email | Capabilities |
| :--- | :--- | :--- | :--- |
| **ADMIN** | Meera Nair | `admin@eduvedha.edu` | Full school control: admissions, classrooms, students, fees, staff/parent users, announcements, leaves |
| **TEACHER** | Ananya Sharma / Priya Verma | `ananya.teacher@eduvedha.edu` / `priya.teacher@eduvedha.edu` | Attendance check-in/out, Parent Diary reports, classroom notices, leave approvals, view enquiries |
| **PARENT** | Rajesh Kumar / Sneha Patel | `rajesh.parent@example.com` / `sneha.parent@example.com` | View own child's diary, attendance, fee receipts, notices, submit leave requests, change password |

### A. Admin / Principal Workflow
```mermaid
flowchart TD
    A["Parent submits 'Book a Campus Visit'<br/>on Login Page (Public)"] --> B["Admin opens 'Admissions' Tab<br/>Reviews Visit & Notes"]
    B --> C["Clicks 'Enroll Student'<br/>Auto-creates Parent Login + Child Profile"]
    C --> D["Admin opens 'Fee Ledger'<br/>Generates Monthly INR Invoice"]
    D --> E["Parent pays via UPI / Card<br/>Admin clicks 'Mark Paid (UPI)'"]
    E --> F["Official Receipt Modal with<br/>Edu Vedha Logo & PAID Stamp"]
```
- **Manage Staff & Parents:** Open **Staff & Parents** → **Add Staff / Parent** to create accounts or click **Disable / Enable** to control access.
- **Student Offboarding:** Open **Students & Safety** → click **Mark Left** (recommended: keeps fee receipts & archives the student) or **Delete** (permanently removes test/duplicate records).

### B. Teacher / Caregiver Workflow
```mermaid
flowchart LR
    T1["1. Check Dashboard<br/>Review Allergy & Safety Watch"] --> T2["2. Attendance Tab<br/>Mark PRESENT / LATE / ABSENT<br/>Log Drop-off & Pickup"]
    T2 --> T3["3. Parent Diary Tab<br/>Log Mood, Meals, Nap,<br/>Potty & Activities"]
    T3 --> T4["4. Notices & Leaves<br/>Post Class Updates &<br/>Approve Parent Leaves"]
```

### C. Parent / Guardian Workflow
```mermaid
flowchart LR
    P1["1. Sign In (Parent Tab)<br/>Use Email + Password"] --> P2["2. Dashboard & Parent Diary<br/>Read Today's Meals, Nap,<br/>Mood & Teacher Notes"]
    P2 --> P3["3. Attendance & Notices<br/>Check Drop-off Time &<br/>Submit Leave Request"]
    P3 --> P4["4. Fee Ledger<br/>View INR Invoices &<br/>Print Official PAID Receipt"]
    P4 --> P5["5. Sidebar 'Password'<br/>Update Private Password"]
```

---

## 6. Repository Structure

```text
Playschool-Management-System/
├── backend/
│   ├── alembic/                 # Database migration scripts (0001_initial_schema.py)
│   ├── app/
│   │   ├── routers/             # auth, dashboard, users, classrooms, children, attendance, daily_logs, fees, announcements, leaves, enquiries
│   │   ├── config.py            # Environment settings
│   │   ├── database.py          # SQLAlchemy engine & session
│   │   ├── main.py              # FastAPI app, security headers, /health, /metrics, /school-info
│   │   ├── migrate.py           # Safe Alembic auto-upgrade & legacy DB stamping
│   │   ├── models.py            # 9 relational ORM tables
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── security.py          # PBKDF2 password hashing & JWT tokens
│   │   └── seed.py              # Idempotent demo data seeder
│   ├── tests/test_api.py        # 7 automated API & RBAC tests
│   ├── Dockerfile               # Non-root Python 3.12-slim container
│   ├── pyproject.toml           # Ruff lint configuration
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── edu-vedha-logo.png   # School circular crest
│   │   └── edu-vedha-bg.jpg     # Sunlit Montessori classroom backdrop
│   ├── src/
│   │   ├── api/client.ts        # Fetch wrapper + INR formatter
│   │   ├── constants/school.ts  # School identity, address, phones, links
│   │   ├── context/AuthContext.tsx
│   │   ├── components/          # Layout (Royal-Blue Glass Sidebar), StatusBadge
│   │   └── pages/               # Login, Dashboard, Students, Classrooms, Attendance, DailyLogs, Fees, Notices, Admissions, Users
│   ├── Dockerfile               # Node 22 build -> Nginx 1.27 Alpine
│   └── nginx.conf
├── deploy/Caddyfile             # Automatic Let's Encrypt HTTPS proxy
├── docs/
│   ├── PRODUCTION-OPS.md        # Alembic, Monitoring, S3 Backups, HTTPS guide
│   └── SCHOOL-ONBOARDING-GUIDE.md # White-label client handover & customization checklist
├── jenkins/                     # EC2 deploy script & containerized Jenkins setup
├── monitoring/                  # Prometheus config & Grafana dashboard JSON
├── scripts/                     # PostgreSQL S3 backup & restore scripts
├── docker-compose.yml           # Full stack + optional monitoring & https profiles
├── Jenkinsfile                  # CI/CD pipeline
└── prompt.md                    # Master prompt to rebuild this project from scratch
