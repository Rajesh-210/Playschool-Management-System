# Production DevOps Operations Guide (Edu Vedha Playschool)

## 1. Alembic Database Migrations
Migrations run automatically on backend startup via [migrate.py](../backend/app/migrate.py).
- Pre-existing EC2 databases created before Alembic are safely stamped to `0001_initial_schema` on first boot.
- To create a new migration after editing `backend/app/models.py`:
  ```bash
  cd backend
  alembic revision --autogenerate -m "describe change"
  ```

## 2. Prometheus & Grafana Monitoring
The FastAPI backend exposes Prometheus metrics at `http://backend:8000/metrics`.

Start the optional monitoring stack alongside the 3 core containers:
```bash
docker compose --profile monitoring up -d
```
- **Prometheus:** `http://<EC2-IP>:9090`
- **Grafana:** `http://<EC2-IP>:3001` (default login: `admin` / `EduVedhaMonitor123!` — override via `GRAFANA_ADMIN_PASSWORD` in `.env`)
- Open the pre-provisioned **Edu Vedha Playschool API Overview** dashboard under **Dashboards → Edu Vedha Playschool**.

## 3. Automated Daily PostgreSQL Backups to AWS S3
1. Attach an IAM Role to your EC2 instance with `s3:PutObject` on your backup bucket and install AWS CLI on EC2 (`sudo apt-get install -y awscli`).
2. Make scripts executable and test once:
   ```bash
   chmod +x scripts/backup-postgres.sh scripts/restore-postgres.sh
   S3_BACKUP_BUCKET=your-eduvedha-backups-bucket ./scripts/backup-postgres.sh
   ```
3. Schedule a daily 2:00 AM UTC cron job (`crontab -e`):
   ```cron
   0 2 * * * S3_BACKUP_BUCKET=your-eduvedha-backups-bucket /var/lib/jenkins/workspace/playschool-management-system/scripts/backup-postgres.sh >> /var/log/playschool-backup.log 2>&1
   ```
4. Restore from any backup file:
   ```bash
   ./scripts/restore-postgres.sh /var/backups/playschool/playschool_YYYYMMDD_HHMMSS.sql.gz
   ```

## 4. Enable Free HTTPS (SSL) on Port 443 with Caddy + `sslip.io`
`sslip.io`, Let's Encrypt, and Caddy are **100% free** (no domain purchase required).

1. Open inbound ports **`80`** and **`443`** (`0.0.0.0/0`) in your **AWS EC2 Security Group**.
2. Either check **`ENABLE_HTTPS`** in Jenkins **Build with Parameters**, or run on EC2:
   ```bash
   docker compose --profile https up -d
   ```
3. Open **`https://3.80.75.215.sslip.io`** — Caddy automatically provisions and renews your free Let's Encrypt TLS certificate (persisted in the `caddy_data` volume).
4. Later, if you buy a custom domain, simply set `APP_DOMAIN=yourdomain.com` in `.env` and re-run `docker compose --profile https up -d`.
