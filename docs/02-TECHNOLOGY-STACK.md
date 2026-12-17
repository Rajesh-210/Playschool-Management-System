# 02 — Technology Stack

Every component listed below is verified directly against [backend/requirements.txt](../backend/requirements.txt), [frontend/package.json](../frontend/package.json), [backend/Dockerfile](../backend/Dockerfile), [frontend/Dockerfile](../frontend/Dockerfile), and [docker-compose.yml](../docker-compose.yml).

---

## 1. Stack Overview Table

| Layer | Technology / Package | Exact Version / Spec | Purpose in Repository |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React + TypeScript | `react` `^18.3.1`, `typescript` `^5.6.2` | Strictly typed single-page web application (`frontend/src/`) |
| **Build Tool** | Vite | `vite` `^6.0.3`, `@vitejs/plugin-react` `^4.3.4` | Fast HMR dev server (`:5173`) & code-split production bundle |
| **Styling & Design** | Tailwind CSS v4 | `tailwindcss` `^4.0.0`, `@tailwindcss/vite` `^4.0.0` | Utility-first frosted crystal & liquid-glass UI system |
| **3D & Motion** | Three.js, Framer Motion, GSAP | `three` `^0.187.0`, `framer-motion` `^15.0.3`, `gsap` `^3.15.1` | Interactive 3D campus/digital universe hero & ScrollTrigger animations |
| **Icons** | Lucide React | `lucide-react` `^0.468.0` | Consistent vector UI icons across all dashboards |
| **Web Server / Proxy** | Nginx Alpine | `nginx:1.27-alpine` (`frontend/Dockerfile`) | Serves built SPA (`try_files`), 100 MB upload limit, gzip, security headers, proxies `/api/` and `/health` |
| **Backend Framework** | FastAPI + Uvicorn | `fastapi>=0.115.0`, `uvicorn[standard]>=0.32.0` | Asynchronous-ready REST API (`/api/v1/*`) + OpenAPI Swagger UI (`/docs`) |
| **Validation & Config** | Pydantic v2 + pydantic-settings | `pydantic>=2.10.0`, `pydantic-settings>=2.6.0` | Strict request/response schemas & `.env` binding |
| **ORM & Migrations** | SQLAlchemy 2 + Alembic | `sqlalchemy>=2.0.36`, `alembic>=1.14.0` | Relational ORM (`backend/app/models.py`) + 15 sequential schema migrations (`0001`–`0015`) |
| **Database Driver & Engine** | PostgreSQL 16 Alpine + psycopg3 | `postgres:16-alpine`, `psycopg[binary]>=3.2.3` | Primary production RDBMS (SQLite supported seamlessly for local dev/pytest) |
| **Auth & Security** | PyJWT + stdlib `hashlib`/`hmac`/`secrets` | `PyJWT>=2.9.0` (HS256) + PBKDF2-HMAC-SHA256 | Stateless JWT with `token_version`, 120k-round password hashes, HMAC-SHA256 6-digit OTPs |
| **Email Transport** | Python `smtplib` + MIME (`email_service.py`) | Python 3.12 stdlib TLS/STARTTLS | Provider-agnostic email layer pre-configured for Gmail SMTP App Passwords |
| **TLS / Reverse Proxy** | Caddy 2 Alpine | `caddy:2-alpine` (`profiles: ["https"]`) | Free automated Let's Encrypt HTTPS certificates via `APP_DOMAIN` / `sslip.io` |
| **Observability** | Prometheus + Grafana | `prometheus:v2.55.1`, `grafana:11.3.0`, `prometheus-fastapi-instrumentator>=7.0.0` | `/metrics` instrumentation + pre-provisioned API latency/status dashboards |
| **Testing & Linting** | Pytest, httpx, Ruff | `pytest>=8.3.0`, `httpx>=0.27.0`, `ruff>=0.8.0` | Automated API integration suite (`backend/tests/test_api.py`) & lint rules |
| **CI/CD & Container Security** | Jenkins + Docker + Trivy | `Jenkinsfile` + `aquasec/trivy:latest` | Automated checkout, compose validation, ruff + pytest, Vite build, CVE image scan, local deploy |

---

## 2. Why These Technology Choices Work Well Together

- **FastAPI + Pydantic v2:** Enforces input constraints (10-digit phones, alphabetic pickup names, password complexity, bounded marks) once at schema boundaries and auto-generates OpenAPI documentation.
- **SQLAlchemy 2 + Alembic (`run_migrations` on startup):** Guarantees every container deployment automatically applies pending schema migrations (`0001` through `0015`) and safely stamps legacy databases.
- **Zero Heavy Runtime Secrets in Containers:** Backend container (`python:3.12-slim`) runs as non-root `appuser`, frontend container (`nginx:1.27-alpine`) serves static compiled JS/CSS without exposing Node.js or backend source code.
- **Stdlib `PBKDF2-HMAC-SHA256` + `HMAC-SHA256`:** Zero C-extension bcrypt wheel compatibility headaches across Alpine/Debian/Windows Python versions while preserving strong cryptographic security.

---

## Related Documentation
- [01-PROJECT-OVERVIEW.md](./01-PROJECT-OVERVIEW.md)
- [04-ARCHITECTURE.md](./04-ARCHITECTURE.md)
- [05-DATABASE-DOCUMENTATION.md](./05-DATABASE-DOCUMENTATION.md)
- [06-CONFIGURATION-GUIDE.md](./06-CONFIGURATION-GUIDE.md)
