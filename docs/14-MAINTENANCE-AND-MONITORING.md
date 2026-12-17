# 14 — Maintenance & Monitoring Guide

---

## 1. Built-In Observability Stack (Prometheus + Grafana)

The FastAPI backend exports Prometheus metrics at `/metrics` via `prometheus-fastapi-instrumentator`. Pre-provisioned monitoring configs live under `monitoring/`:
- [monitoring/prometheus.yml](../monitoring/prometheus.yml) scrapes `backend:8000/metrics` every 15s.
- [monitoring/grafana/provisioning/dashboards/playschool-api.json](../monitoring/grafana/provisioning/dashboards/playschool-api.json) visualizes request rate, HTTP status codes (`2xx`/`4xx`/`5xx`), and API latency.

Start monitoring containers anytime without interrupting the app:
```bash
docker compose --profile monitoring up -d
```
- **Prometheus:** `http://<SERVER-IP>:9090` (restrict to admin IP!)
- **Grafana:** `http://<SERVER-IP>:3001` (`GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` from `.env`)

---

## 2. Everyday Operational Commands

### Container Health, Logs & Resource Usage
```bash
# Container status & healthchecks
docker ps -a

# Live CPU, memory, and network I/O per container
docker stats --no-stream

# Tail application logs (never expose PII publicly)
docker compose logs -f --tail=100 backend frontend caddy

# Check backend /health readiness
curl -fsS http://localhost:3000/health
```

### Host CPU, RAM & SSD Disk Usage
```bash
# Host disk space (watch /var/lib/docker and /var/backups/playschool)
df -h

# Docker disk breakdown (images, build cache, volumes)
docker system df

# Available memory & swap
free -h

# Live CPU/process view
top
```

---

## 3. PostgreSQL Health & Performance Queries

Run inside `playschool-postgres`:
```bash
# Active connections by state
docker exec playschool-postgres psql -U playschool_user -d playschool_db -c \
  "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;"

# Long-running queries (>5 seconds)
docker exec playschool-postgres psql -U playschool_user -d playschool_db -c \
  "SELECT pid, now() - query_start AS duration, left(query, 80) FROM pg_stat_activity WHERE state != 'idle' AND now() - query_start > interval '5 seconds';"

# Database & largest table sizes
docker exec playschool-postgres psql -U playschool_user -d playschool_db -c \
  "SELECT relname AS table_name, pg_size_pretty(pg_total_relation_size(relid)) AS total_size FROM pg_catalog.pg_statio_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 10;"
```

---

## 4. Daily, Weekly & Monthly Maintenance Schedule

| Cadence | Operational Checklist |
| :--- | :--- |
| **Daily *(Automated + 2 min check)*** | Verify `/var/log/playschool-backup.log` succeeded & S3 snapshot exists; verify `/health` `200`; glance at Grafana `5xx` rate & host disk (`df -h < 75%`). |
| **Weekly** | Inspect `AuthAuditLog` (Admin → **Staff & Parents → Email OTP Settings**) for unusual lockouts/brute-force spikes; prune dangling build cache safely: `docker image prune -f` **(NEVER `docker volume prune` or `down -v`!)**. |
| **Monthly** | Perform a **test restore** of the latest S3 backup into a scratch container (`scripts/restore-postgres.sh`); apply Ubuntu security updates (`sudo apt-get update && sudo apt-get upgrade -y`); check media volume disk usage (`media_uploads`); verify SSL cert expiry (`openssl s_client -connect <DOMAIN>:443 </dev/null 2>/dev/null \| openssl x509 -noout -dates`). |
| **Quarterly / Annually** | Review Admin & Staff active accounts (`UsersPage`); archive or clean graduated students; rotate `JWT_SECRET_KEY` / Google App Password if staff changes. |

---

## Related Documentation
- [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)
- [09-TROUBLESHOOTING.md](./09-TROUBLESHOOTING.md)
- [deployment/backup-restore/README.md](./deployment/backup-restore/README.md)
