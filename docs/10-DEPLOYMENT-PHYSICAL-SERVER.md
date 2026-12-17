# 10 — Physical On-Premise Server Deployment

This guide covers deploying the School Management Application onto an **on-premise physical server** inside a school office/server rack using **Ubuntu Server LTS + Docker Compose + Nginx/Caddy**.

---

## 1. On-Premise Architecture

```mermaid
flowchart LR
    Campus["Campus Staff & Admin PCs (LAN)<br/>+ Parents (Internet via Static IP / DDNS)"] --> Router["School Router / Firewall<br/>Port Forward 80 & 443 -> Server LAN IP"]
    Router --> Proxy["Caddy 2 (:80 / :443 HTTPS)<br/>or Host Nginx Reverse Proxy"]
    Proxy --> FE["playschool-frontend (:80)"]
    FE -->|/api & /health| BE["playschool-backend (:8000)"]
    BE --> PG[("playschool-postgres (:5432)<br/>RAID-1 NVMe SSD + postgres_data")]
    UPS["Online Double-Conversion UPS<br/>(Graceful Shutdown via NUT)"] -.-> PG
    BG["Nightly Backup Cron (02:00)"] --> NAS["External USB / Local NAS + Off-site Cloud S3"]
```

---

## 2. Server Hardware Specifications

| Tier | Students | CPU | RAM | Storage (OS + DB + Media) | Storage Redundancy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Minimum (Pre-Primary / Small)** | Up to 500 | 2 Cores (x86_64) | 4 GB ECC/DDR4 | 120 GB Enterprise SSD | 2× SSDs in **RAID-1** recommended |
| **Recommended (Growing K–5)** | 500–2,000 | 4 Cores / 8 Threads | 8–16 GB ECC | 250–500 GB NVMe SSD | **RAID-1** (hardware or `mdadm` ZFS mirror) |
| **High Load (Media-Heavy Campus)** | 2,000–5,000+ | 8+ Cores | 16–32 GB ECC | 1 TB NVMe SSD (separate media mount) | **RAID-1 / RAID-10** + dedicated NAS/S3 |

### Hardware & Infrastructure Essentials
- **Operating System:** **Ubuntu Server 24.04 LTS** (64-bit) — minimal install, OpenSSH enabled.
- **UPS & Power Protection:** An **Online Pure-Sine-Wave UPS** (minimum 1–2 kVA covering server + router/ONT, 20–45 min runtime) configured with `nut` (`Network UPS Tools`) to cleanly run `docker compose stop` before battery depletion—preventing PostgreSQL WAL corruption during sudden power cuts.
- **Internet & Network:** Symmetrical broadband fiber (minimum **50–100 Mbps**) if parents access externally; **Static Public IPv4** from ISP (or DDNS) with router ports `80` and `443` forwarded to the server's static LAN IP (`192.168.x.x`), plus Gigabit Ethernet to campus office switches.

---

## 3. Step-by-Step Ubuntu Server LTS Deployment

### Step 1: OS Update, Firewall & Static Utilities
```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y git curl ca-certificates ufw fail2ban awscli

# Configure UFW Firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### Step 2: Install Docker Engine & Docker Compose Plugin
```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker "$USER"
newgrp docker
sudo systemctl enable --now docker
```

### Step 3: Clone Repo & Configure `.env`
```bash
sudo mkdir -p /opt/playschool && sudo chown "$USER:$USER" /opt/playschool
git clone <YOUR_GIT_REPO_URL> /opt/playschool
cd /opt/playschool
cp .env.example .env
chmod 600 .env
```
Edit `.env` with `nano .env`:
- Generate strong `JWT_SECRET_KEY` (`openssl rand -hex 32`) and `POSTGRES_PASSWORD`.
- Set `APP_DOMAIN=portal.yourschool.in` (pointed to your school's static public IP via DNS `A` record; or use LAN/Nginx HTTP if internal-only).
- Configure `CORS_ORIGINS=https://portal.yourschool.in`, `PUBLIC_APP_URL=https://portal.yourschool.in`, and your Gmail App Password (`SMTP_*`).
- Set `SEED_ON_STARTUP=false` for clean production startup.

### Step 4: Start Containers, Reverse Proxy & SSL
- **With Public Domain + Automatic Let's Encrypt HTTPS (Caddy):**
  ```bash
  docker compose --profile https up --build -d
  ```
- **LAN-Only School Intranet (or External Host Nginx Proxy):**
  ```bash
  docker compose up --build -d
  ```
  See [deployment/nginx/README.md](./deployment/nginx/README.md) for placing host Nginx in front of port `3000` with self-signed or commercial SSL certificates.

### Step 5: Verify Health & Monitoring
```bash
curl -fsS http://localhost:3000/health
docker compose --profile monitoring up -d   # Optional Prometheus (:9090) & Grafana (:3001)
```

### Step 6: Configure Automated Backups (Local + Off-Site!)
Schedule [scripts/backup-postgres.sh](../scripts/backup-postgres.sh) via cron (`crontab -e`):
```cron
0 2 * * * S3_BACKUP_BUCKET=school-offsite-backups /opt/playschool/scripts/backup-postgres.sh >> /var/log/playschool-backup.log 2>&1
```
Also sync `/var/backups/playschool` to a separate physical external USB SSD / NAS **and** off-site cloud storage so a fire, theft, or motherboard failure never destroys school records.

---

## Related Documentation
- [deployment/physical-server/README.md](./deployment/physical-server/README.md)
- [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)
- [13-DATABASE-SCALING-STRATEGY.md](./13-DATABASE-SCALING-STRATEGY.md)
