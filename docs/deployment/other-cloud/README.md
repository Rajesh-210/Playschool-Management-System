# Other Cloud Providers Quick Runbook (DigitalOcean, Hetzner, Azure, GCP)

See full guide & cost comparison: [../../12-DEPLOYMENT-OTHER-CLOUD.md](../../12-DEPLOYMENT-OTHER-CLOUD.md)

## Universal Steps Across Clouds
1. Provision Ubuntu 24.04 LTS VM/Droplet (`2–4 vCPU`, `4 GB RAM`, `50+ GB SSD`).
2. Open Firewall / NSG / Cloud Firewall ports `80/tcp`, `443/tcp`, and `22/tcp` (Admin IP only).
3. Install Docker Engine + Compose plugin (`docker compose version` >= v2).
4. Point DNS `A` record (or `<VM-IP>.sslip.io`) and set `APP_DOMAIN`, `PUBLIC_APP_URL`, `CORS_ORIGINS` in `.env`.
5. Launch `docker compose --profile https up --build -d`.
6. *(Optional Managed DB)* Set `DATABASE_URL=postgresql+psycopg://user:pass@managed-host:5432/playschool_db?sslmode=require` in `.env`.
