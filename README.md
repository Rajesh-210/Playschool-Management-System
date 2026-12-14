# Edu Vedha International Play School — Management System

Fullstack Playschool Management System for **Edu Vedha International Play School** (*Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana* | Contact: `9666464601`, `9666464689`), built with **FastAPI (Python)**, **React (TypeScript + Tailwind CSS)**, and **PostgreSQL**, containerized into **3 Docker services** (`frontend`, `backend`, `postgres`).

## Architecture

- **Frontend (`frontend/`):** React + Vite + TypeScript UI, served by Nginx on port `3000` (proxies `/api/*` and `/health` to `backend:8000`).
- **Backend (`backend/`):** FastAPI REST API with JWT RBAC (`ADMIN`, `TEACHER`, `PARENT`), SQLAlchemy ORM, `/health` probe, Swagger UI (`/docs`), and auto-seeded INR (`₹`) playschool dataset.
- **Database (`postgres`):** PostgreSQL 16 with persistent volume `postgres_data`.

## Quick Start with Docker Compose (3 Containers)

```bash
cp .env.example .env
docker compose up --build -d
```

- **Web App:** http://localhost:3000
- **API Swagger Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/health

## Demo Login Accounts (Password: `Password123!`)

| Role | Name | Email |
| :--- | :--- | :--- |
| **Admin / Principal** | Meera Nair | `admin@eduvedha.edu` |
| **Teacher** | Ananya Sharma | `ananya.teacher@eduvedha.edu` |
| **Teacher** | Priya Verma | `priya.teacher@eduvedha.edu` |
| **Parent** | Rajesh Kumar | `rajesh.parent@example.com` |
| **Parent** | Sneha Patel | `sneha.parent@example.com` |

## Local Development (Without Docker)

### Backend (uses SQLite fallback when `DATABASE_URL` is unset)
```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Running Backend Tests
```bash
cd backend
pytest
```

## Jenkins CI/CD Pipeline & Setup

A declarative [Jenkinsfile](./Jenkinsfile) and Jenkins server setup ([jenkins/README.md](./jenkins/README.md)) are included to run `docker compose config -q`, lint (`ruff`), build & test the FastAPI backend (`pytest`), build the React frontend, scan images with Trivy, and deploy to AWS EC2 via SSH ([jenkins/deploy-ec2.sh](./jenkins/deploy-ec2.sh)) or locally on the Jenkins host.

## Production Operations (Alembic, Monitoring, S3 Backups, HTTPS)

See [docs/PRODUCTION-OPS.md](./docs/PRODUCTION-OPS.md) for Alembic migrations, Prometheus & Grafana (`docker compose --profile monitoring up -d`), daily PostgreSQL S3 backups ([scripts/backup-postgres.sh](./scripts/backup-postgres.sh)), and Let's Encrypt HTTPS via Caddy ([deploy/Caddyfile](./deploy/Caddyfile)).

