# 12 — Other Cloud Providers, Capacity Sizing & Cost Optimization

This guide covers deploying the exact same Docker stack across **DigitalOcean, Hetzner Cloud, Microsoft Azure, and Google Cloud Platform**, plus hardware sizing recommendations and cost-reduction strategies.

---

## 1. Multi-Cloud Provider Comparison

| Feature | DigitalOcean | Hetzner Cloud | Microsoft Azure | Google Cloud Platform |
| :--- | :--- | :--- | :--- | :--- |
| **Compute Service** | Droplets | Cloud Servers (`CX`/`CPX`) | Azure Virtual Machines (`B`/`D` series) | Compute Engine (`e2-small` / `e2-medium`) |
| **Managed PostgreSQL** | DO Managed PostgreSQL | Self-managed Docker / external | Azure Database for PostgreSQL Flexible Server | Cloud SQL for PostgreSQL |
| **Object Storage (Backups/Media)** | Spaces (`S3`-compatible) | Storage Box / Object Storage | Azure Blob Storage | Google Cloud Storage (`gsutil`) |
| **Networking & Firewall** | Cloud Firewalls + VPC (free basic) | Cloud Firewalls + Private Networks | NSGs + VNet | VPC Firewall Rules |
| **Automated Snapshots** | Built-in weekly/daily Droplet backups | Cloud Snapshots & Backups | Azure Backup | Persistent Disk Snapshots |
| **Deployment Simplicity** | **Very High** (clean UI + App Platform option) | **Very High** (lowest €/RAM cost) | Medium (enterprise IAM/RBAC) | Medium-High (Cloud Run / GCE) |
| **India Region Presence** | Yes (`BLR1` Bengaluru) | EU / US / SG | Yes (`Central India` Pune) | Yes (`asia-south1` Mumbai) |

### Provider-Specific Notes
- **DigitalOcean / Hetzner Cloud (Ubuntu 24.04):** Deployment commands are **identical** to Ubuntu EC2 (`docker compose --profile https up --build -d`). For DigitalOcean Spaces backups, pass `--endpoint-url https://blr1.digitaloceanspaces.com` to AWS CLI `s3 cp`.
- **Azure / GCP:** Open `80` and `443` in Azure Network Security Group (NSG) or GCP VPC Firewall (`http-server`, `https-server` tags). Note Azure Database for PostgreSQL Flexible Server and Cloud SQL **require SSL/TLS connections** (`?sslmode=require` in `DATABASE_URL`).
- **Managed Containers (Azure Container Apps / GCP Cloud Run):** Because the backend stores activity photos/videos in `media_uploads` local volume and OTP cooldown buckets in memory, keep **Compute VM / Droplet + Docker Compose** unless you first migrate media to Object Storage and rate limits to Redis.

---

## 2. Server Capacity & Hardware Sizing Estimates

> **Disclaimer:** These figures are **preliminary planning estimates**, not guaranteed capacity limits. Validate capacity under load testing and real media upload volumes using Grafana/Prometheus metrics.

| Scenario | Students | Total Active Users *(Parents + Staff)* | Typical Peak Concurrency | Initial Suggested RAM | Initial Suggested vCPU | SSD Storage *(DB + OS + Media)* | Hosting Topology |
| :--- |---:|---:|---:|---:|---:|---:| :--- |
| **Small School** | Up to 500 | ~650–900 | 30–80 users | **2–4 GB** | **2 vCPU** | 40–60 GB NVMe/SSD | Single VM + Docker Postgres + S3 backups |
| **Medium School** | 500–2,000 | ~1,200–3,000 | 100–250 users | **4–8 GB** | **2–4 vCPU** | 100–200 GB SSD | App VM (4 GB) + Managed PostgreSQL (2–4 GB) |
| **Large School** | 2,000–5,000 | ~4,000–8,000 | 300–700 users | **8–16 GB** | **4–8 vCPU** | 250–500 GB SSD + Object Storage | Separate App Server + Managed PG + PgBouncer |
| **Very Large School** | 5,000–10,000+ | 12,000+ | 800–2,000+ users | **16–32 GB** | **8+ vCPU** | 500 GB+ NVMe + S3/Object Media | LB + Stateless App Nodes (with Redis) + Primary/Replica RDS |

### What Actually Drives Resource Usage?
- **Database Rows vs RAM:** Even 10,000 students × 200 school days = ~2M `attendance` rows (~300–600 MB in PostgreSQL) fits easily inside 4 GB RAM when properly indexed.
- **Media Uploads (`100 MB` max video cap):** Video galleries dominate **disk** and **bandwidth**, NOT Postgres rows. Heavy video usage triggers storage upgrades or S3 offloading long before CPU saturates.
- **Scorecard Printing & Auth bursts:** Peak load happens at morning attendance (8:45–9:30 AM), fee due dates, and result-day scorecard viewing.
- **When to Scale:** Watch `free -h`, `df -h`, and Grafana API p95 latency: scale **vertically** when sustained RAM > 75% or CPU > 70%; move DB to **Managed RDS/Cloud SQL** when HA/PITR or multi-node separation is required; split **horizontally** (after adding Redis rate-limiting + S3 media) when single-node FastAPI saturates.

---

## 3. Indicative Monthly Cost Comparison (INR & USD)

> **Pricing Transparency Notice:** Figures below are **planning estimates** (NOT guaranteed vendor quotes), assuming **730 hours/month**, **on-demand Linux pricing**, **Mumbai / Bengaluru / nearest Asia-Pacific or EU tier**, **50 GB SSD**, ~**100–500 GB egress**, basic daily snapshots/backups, and **exclude GST / local taxes**. Verify live calculators at AWS, DigitalOcean, Hetzner, Azure, and GCP before purchasing.

### Small School Architecture (Up to 500 Students — Docker All-in-One)
| Option | Typical Specs | Indicative USD / mo | Indicative INR / mo *(~₹84–85/USD)* | Notes |
| :--- | :--- |---:|---:| :--- |
| **Hetzner Cloud (`CX22`/`CPX21` + backups)** | 2–3 vCPU, 4 GB RAM, 40–80 GB NVMe | ~\$5–\$9 | ~₹420–₹765 | Lowest cost; EU/SG data center |
| **DigitalOcean Basic Droplet (`BLR1`)** | 2 vCPU, 4 GB RAM, 80 GB SSD + Snapshots | ~\$24–\$29 | ~₹2,000–₹2,465 | India region; straightforward billing |
| **AWS EC2 (`ap-south-1`, `t3.small` + 50 GB `gp3` + S3)** | 2 vCPU, 2 GB RAM (+ 2 GB swap) | ~\$20–\$26 | ~₹1,700–₹2,210 | Tight RAM without swap; drops ~30% with 1-yr Savings Plan |
| **GCP (`e2-small`) / Azure (`B2s`)** | 2 vCPU, 2–4 GB RAM + 50 GB SSD | ~\$22–\$35 | ~₹1,850–₹2,975 | Higher baseline egress fees |

### Medium School Architecture (500–2,000 Students — App Server + Managed PostgreSQL)
| Option | Typical Specs | Indicative USD / mo | Indicative INR / mo | Notes |
| :--- | :--- |---:|---:| :--- |
| **DigitalOcean Droplet (4 GB) + Managed PG (2 GB)** | 2+1 vCPU, 6 GB total | ~\$39–\$55 | ~₹3,300–₹4,675 | Zero DB maintenance overhead |
| **AWS EC2 `t3.medium` (4 GB) + RDS `db.t4g.small` (2 GB)** | 2+2 vCPU, 50 GB gp3 + S3 | ~\$55–\$80 | ~₹4,675–₹6,800 | Automated backups + PITR + Mumbai latency |

### Large / High-Availability Architecture (2,000–5,000+ Students)
| Option | Typical Specs | Indicative USD / mo | Indicative INR / mo | Notes |
| :--- | :--- |---:|---:| :--- |
| **AWS `t3.large` (×1–2) + ALB + Multi-AZ RDS `db.t4g.medium` + S3** | 8+ GB App + HA DB | ~\$140–\$240+ | ~₹11,900–₹20,400+ | Enterprise HA + SLA |

---

## 4. Cost-Reduction Strategy (Without Sacrificing Security)

1. **Right-Size First:** Avoid launching `8 GB+` or Multi-AZ RDS for a 150-student preschool; start on a single `2–4 GB` instance with encrypted S3 daily `pg_dump` snapshots.
2. **Use Managed DB Only When Justified:** Keep PostgreSQL in Docker (`postgres_data`) for single-campus small schools; switch to RDS/Managed PG once losing 15 minutes of data or 30 minutes of downtime becomes unacceptable.
3. **Skip Unnecessary NAT Gateways & Load Balancers:** On single-EC2 setups, Caddy provides free HTTPS directly in public subnets—avoiding AWS ALB (~\$18–\$25/mo) and NAT Gateways (~\$32+/mo + per-GB fees).
4. **Control Media Growth:** Compress/resize classroom photos before upload and enforce MP4 length/resolution caps so `media_uploads` doesn't force expensive EBS expansions; offload to S3/Spaces when media passes ~30 GB.
5. **Lifecycle Retention on Backups:** Use `RETENTION_DAYS=7` locally + S3 lifecycle rule expiring daily backups after 30–60 days (keep monthly snapshots in S3 Glacier Instant Retrieval).
6. **Commit Only Once Predictable:** Once a school operates smoothly for 2–3 months, apply AWS 1-Year Compute Savings Plans (~25–35% savings). Avoid Spot instances for the primary PostgreSQL host!

### Recommended Reference Setups
- **Tier 1 (Lowest Cost — Small School ≤500):** Single 2 vCPU / 4 GB VPS/EC2 (`t3.small` or DO `4GB` or Hetzner `CX22`) + Docker Postgres + Caddy Auto-TLS + daily S3 `pg_dump` + cron media tar backup (~₹450–₹2,200/mo).
- **Tier 2 (Balanced Production — Medium School 500–2,000):** `4 GB` App VM + Managed PostgreSQL (`db.t4g.small` / DO Managed PG) with PITR + CloudWatch/Prometheus alerts + S3 backup retention (~₹3,300–₹6,800/mo).
- **Tier 3 (High Availability — Large 2,000–5,000+):** Load Balancer + multi-node App servers (requires moving `_otp_resend_history` rate limiter to Redis & uploads to S3) + Multi-AZ RDS + Read Replica (~₹12,000–₹20,000+/mo).

---

## Related Documentation
- [deployment/other-cloud/README.md](./deployment/other-cloud/README.md)
- [11-DEPLOYMENT-AWS-EC2.md](./11-DEPLOYMENT-AWS-EC2.md)
- [13-DATABASE-SCALING-STRATEGY.md](./13-DATABASE-SCALING-STRATEGY.md)
