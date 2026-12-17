# Docker & Docker Compose Reference

Verified against [../../../docker-compose.yml](../../../docker-compose.yml), [../../../backend/Dockerfile](../../../backend/Dockerfile), and [../../../frontend/Dockerfile](../../../frontend/Dockerfile).

## Services & Profiles
| Service | Container | Profile | Port Mapping |
| :--- | :--- | :--- | :--- |
| `postgres` | `playschool-postgres` | *(core)* | `${POSTGRES_PORT:-5432}:5432` |
| `backend` | `playschool-backend` | *(core)* | `8000:8000` |
| `frontend` | `playschool-frontend` | *(core)* | `${FRONTEND_PORT:-3000}:80` |
| `caddy` | `playschool-caddy` | `https` | `80:80`, `443:443` |
| `prometheus` | `playschool-prometheus` | `monitoring` | `9090:9090` |
| `grafana` | `playschool-grafana` | `monitoring` | `3001:3000` |

## Common Operations
```bash
# Core + HTTPS
docker compose --profile https up --build -d

# Full stack (App + HTTPS + Prometheus & Grafana)
docker compose --profile https --profile monitoring up -d

# Inspect logs without interrupting services
docker compose logs -f --tail=80 backend frontend caddy

# Rebuild single service cleanly
docker compose up --build -d backend
```
> **Warning:** Never run `docker compose down -v` in production — the `-v` flag deletes `postgres_data`, `media_uploads`, and `caddy_data` volumes permanently!
