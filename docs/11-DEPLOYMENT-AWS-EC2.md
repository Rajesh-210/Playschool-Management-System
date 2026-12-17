# 11 — AWS EC2 Deployment Guide

Complete AWS deployment architecture and step-by-step setup matching this repository's [Jenkinsfile](../Jenkinsfile), [docker-compose.yml](../docker-compose.yml), [deploy/Caddyfile](../deploy/Caddyfile), and [scripts/backup-postgres.sh](../scripts/backup-postgres.sh).

---

## 1. AWS Services Evaluated

| AWS Service | Role in Architecture | When Required |
| :--- | :--- | :--- |
| **Amazon EC2** | Runs Ubuntu 24.04 + Docker containers (Frontend, Backend, Caddy, optionally Postgres & Jenkins) | Always (compute host) |
| **Amazon EBS (`gp3`)** | Root SSD & persistent storage for `postgres_data`, `media_uploads`, `caddy_data` | Always (`gp3` 30–100 GB recommended) |
| **Amazon Security Groups** | Virtual stateful firewall controlling ports `22`, `80`, `443`, `8080` | Always |
| **Amazon S3** | Encrypted off-site PostgreSQL dump archive (`aws s3 cp --sse AES256`) | **Always recommended in Prod** |
| **AWS IAM (Instance Profile)** | Grants EC2 `s3:PutObject` / `s3:ListBucket` without storing static AWS access keys in `.env` | Recommended for S3 backups |
| **Amazon Route 53** | Custom domain DNS (`A` record pointing `portal.school.in` → Elastic IP) | Optional (`sslip.io` works free without a domain) |
| **Amazon RDS (PostgreSQL 16)** | Managed DB with Multi-AZ, automated snapshots & PITR | Medium/Large schools (Option B below) |
| **ALB + AWS Certificate Manager (ACM)** | Managed load balancer + free wildcard SSL across multiple EC2 backend instances | Only when scaling horizontally across >1 EC2 |
| **Amazon CloudWatch** | Host CPU/disk/memory alarms & log shipping | Recommended for Medium/Large schools |

---

## 2. Four AWS Architecture Tiers

```mermaid
flowchart TB
    subgraph Opt1["Architecture 1: Single EC2 + Docker Compose (Lowest Cost)"]
        E1["EC2 t3.small (EBS gp3)<br/>Caddy + Nginx + FastAPI + Postgres 16"] --> S3_1["S3 Backup Bucket"]
    end
    subgraph Opt2["Architecture 2: EC2 App + Amazon RDS (Balanced Prod)"]
        E2["EC2 t3.small / t3.medium<br/>Caddy + Nginx + FastAPI"] --> RDS["Amazon RDS PostgreSQL 16<br/>(Automated Backups + PITR)"]
        E2 --> S3_2["S3 Backups / Media"]
    end
    subgraph Opt3["Architecture 3: ALB + Multi-EC2 + RDS + S3 (High Availability)"]
        ALB["Application Load Balancer + ACM SSL"] --> ASG["EC2 Auto Scaling (AZ-a & AZ-b)<br/>Stateless Frontend & FastAPI"]
        ASG --> RDS3["RDS Multi-AZ Primary + Standby"]
    end
```

1. **EC2 with Docker + PostgreSQL on Same Instance:** What this repo ships out of the box (`docker compose --profile https up -d`). Zero RDS cost; lowest complexity; ideal for 100–1,000 students when paired with daily S3 `pg_dump` backups.
2. **EC2 App + Separate Managed Amazon RDS PostgreSQL:** Decouples compute from DB, gains Point-In-Time Recovery, automatic patching, and independent IOPS scaling. Update only `DATABASE_URL` in `.env`.
3. **EC2 + RDS + S3 Media Storage *(Planned app refactor)*:** Offloads `media_uploads` (`activities.py`) from EBS to S3 so app servers become 100% stateless. *(Currently `media_uploads` is a local Docker volume; S3 holds DB backups).*
4. **ALB + ACM TLS + Multiple EC2 Instances + Multi-AZ RDS:** Multi-AZ fault tolerance for 3,000–10,000+ students. *(Note: Backend currently uses in-memory OTP cooldown buckets `_otp_resend_history` in `routers/auth.py` — multi-instance horizontal scaling requires moving those rate-limit buckets to Redis first!)*

---

## 3. Step-by-Step AWS EC2 Deployment (Ubuntu 24.04 + Docker + HTTPS)

### Step 1: Launch EC2 & Allocate Elastic IP
1. Choose **Ubuntu Server 24.04 LTS (64-bit x86)** (`t3.small` = 2 vCPU / 2 GB RAM recommended; `t2.micro`/`t3.micro` with 2 GB swap works only for light testing).
2. Configure **30–50 GB `gp3` EBS volume** (enable *Delete on termination = No* or attach separate data EBS for safety).
3. Allocate an **Elastic IP** and associate it with the instance so IP never changes across stops/starts.
4. Attach an **IAM Role** with `s3:PutObject`, `s3:GetObject`, `s3:ListBucket` scoped to `arn:aws:s3:::your-school-backups/*`.
5. Configure **Inbound Security Group Rules:**
   - `22` (SSH) → **My IP only**
   - `80` (HTTP) & `443` (HTTPS) → `0.0.0.0/0` (required for Caddy Let's Encrypt HTTP-01 renewal)
   - `8080` (Jenkins, if hosted here) → **My IP + GitHub Webhook CIDR**
   - **Do NOT open `5432` or `8000` to `0.0.0.0/0`.**

### Step 2: Harden SSH & Install Docker / Swap
```bash
# Add 2 GB swap (protects against OOM during Vite/Docker builds on 2 GB instances)
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Install Docker, Compose v2, Git & AWS CLI
sudo apt-get update && sudo apt-get install -y git docker.io docker-compose-v2 awscli
sudo usermod -aG docker "$USER"
sudo systemctl enable --now docker
```

### Step 3: Clone Code, Set `.env` & Deploy
*(Or configure Jenkins directly per [jenkins/README.md](../jenkins/README.md).)*
```bash
git clone <YOUR_GIT_REPO_URL> /opt/playschool
cd /opt/playschool
cp .env.example .env
chmod 600 .env
nano .env
```
Update `.env` (use your Elastic IP or custom Route 53 domain):
```env
POSTGRES_PASSWORD=<STRONG_PASSWORD>
DATABASE_URL=postgresql+psycopg://playschool_user:<STRONG_PASSWORD>@postgres:5432/playschool_db
JWT_SECRET_KEY=<OUTPUT_OF_openssl_rand_-hex_32>
CORS_ORIGINS=https://3.95.174.91.sslip.io
APP_DOMAIN=3.95.174.91.sslip.io
PUBLIC_APP_URL=https://3.95.174.91.sslip.io
SEED_ON_STARTUP=false

EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=school@gmail.com
SMTP_PASS=<16_CHAR_APP_PASSWORD>
SMTP_FROM=school@gmail.com
```
Launch containers with Caddy Auto-HTTPS:
```bash
docker compose --profile https up --build -d
curl -fsS http://localhost:3000/health
```

### Step 4: DNS & Route 53 (When Using Custom Domain, e.g. `www.yourschool.com`)
1. In **Route 53 Hosted Zone** (or your DNS registrar), create **`A` records** for `www` (and optionally `@`) pointing to your EC2 **Elastic IP** (`TTL 300`), and verify propagation with `nslookup www.yourschool.com`.
2. Ensure Security Group ports **`80` and `443`** are open from `0.0.0.0/0`, then update `APP_DOMAIN`, `PUBLIC_APP_URL`, and `CORS_ORIGINS` in `.env` and recreate Caddy/Backend:
   ```bash
   docker compose --profile https up -d caddy backend
   docker logs playschool-caddy --tail 40
   ```
   Caddy automatically fetches and renews Let's Encrypt TLS certificates inside the `caddy_data` volume. *(ACM is only attached to ALB/CloudFront, not directly inside EC2 containers.)* See [deployment/ssl/README.md](./deployment/ssl/README.md) for Cloudflare tips and apex-to-`www` redirects.

### Step 5: Ongoing Updates (GitHub Webhook + Jenkins), Backups & Disaster Recovery
- **Automatic CI/CD Deploys:** Configure a GitHub Webhook (`http://<EC2-IP>:8080/github-webhook/` + `GitHub hook trigger for GITScm polling`) following [jenkins/README.md](../jenkins/README.md) so every `git push origin main` automatically runs Ruff, Pytest, Vite build, Trivy scan, and `docker compose --profile https up --build -d`.
- **Daily S3 Backup:** Schedule `S3_BACKUP_BUCKET=your-bucket ./scripts/backup-postgres.sh` via cron (see [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)).
- **EC2 Termination Recovery:** Launch new Ubuntu EC2 + Docker → clone repo + restore `.env` → start Postgres container → run `./scripts/restore-postgres.sh <downloaded_s3_dump.sql.gz>` + extract archived `media_uploads` volume → start all containers.

---

## Related Documentation
- [deployment/aws-ec2/README.md](./deployment/aws-ec2/README.md)
- [12-DEPLOYMENT-OTHER-CLOUD.md](./12-DEPLOYMENT-OTHER-CLOUD.md)
- [13-DATABASE-SCALING-STRATEGY.md](./13-DATABASE-SCALING-STRATEGY.md)
