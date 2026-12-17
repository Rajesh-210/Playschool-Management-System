# Physical Server Deployment Quick Runbook

See full guide: [../../10-DEPLOYMENT-PHYSICAL-SERVER.md](../../10-DEPLOYMENT-PHYSICAL-SERVER.md)

## Quick Bring-Up (Ubuntu Server 24.04 LTS)
```bash
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw enable
git clone <YOUR_GIT_REPO_URL> /opt/playschool && cd /opt/playschool
cp .env.example .env && chmod 600 .env
# Edit .env with strong POSTGRES_PASSWORD, JWT_SECRET_KEY, APP_DOMAIN, CORS_ORIGINS, SMTP_*
docker compose --profile https up --build -d
curl -fsS http://localhost:3000/health
```
