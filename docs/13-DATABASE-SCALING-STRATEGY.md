# 13 — PostgreSQL Persistent Storage & Database Scaling Strategy

Currently, [docker-compose.yml](../docker-compose.yml) runs `postgres:16-alpine` backed by a Docker named volume:

```yaml
volumes:
  postgres_data:
```

This document answers directly whether `postgres_data` is sufficient for production, compares hosting/scaling paths, and gives a safe zero-loss migration guide from Docker PostgreSQL to Managed PostgreSQL.

---

## A. Understanding the Current `postgres_data` Volume Setup

### Core Docker & Storage Terminology (Plain Language)
| Concept | What It Is & How It Behaves |
| :--- | :--- |
| **Docker Image** (`postgres:16-alpine`) | Read-only software blueprint. Holds zero student records. |
| **Docker Container** (`playschool-postgres`) | Ephemeral running process. Replaced on every `docker compose up --build` or upgrade. |
| **Docker Named Volume** (`postgres_data`) | Managed persistent directory on the host SSD (`/var/lib/docker/volumes/playschool_postgres_data/_data`) mounted to `/var/lib/postgresql/data`. **Survives container restarts and upgrades.** Deleted **only** by explicit `docker volume rm` or `docker compose down -v`. |
| **Host Bind Mount** (`./pgdata:/var/lib/...`) | Maps a custom chosen folder on the host directly (e.g., an attached secondary EBS disk). Easier to point at separate storage; must manage UID permissions carefully. |
| **Database Backup** (`pg_dump`) | Point-in-time logical/physical snapshot copied **off the server** (e.g., S3). Protects against accidental deletion, disk corruption, ransomware, or `DROP TABLE`. |
| **Database Replication** | Live streaming copy on a standby/replica server. Protects against hardware failure and allows read offloading, **NOT** accidental `DELETE` without delayed recovery! |

### What Happens If Things Go Wrong?
- `docker compose restart` / image rebuild → **Data is 100% preserved.**
- Accidental `docker compose down -v` or `docker volume prune` on an unmounted volume → **Volume is permanently deleted!**
- Keeping `postgres_data` ONLY on the EC2 root disk with no off-site backup → **Single Point of Failure (SPOF):** terminating EC2 or corrupting EBS wipes the entire school database.

---

## B. Direct Answer: Is `postgres_data` Docker Volume Enough for Production?

**Yes — for a small or medium single-campus school (up to ~1,000–2,000 students), Docker PostgreSQL with `postgres_data` IS production-viable IF all 6 conditions hold:**
1. Reliable SSD storage (e.g., AWS EBS `gp3` or physical RAID-1 SSD) with disk alerts (<75% usage).
2. Automated **daily off-site backups** to S3 (`scripts/backup-postgres.sh`) + tested monthly restores.
3. PostgreSQL port `5432` is NOT exposed publicly on `0.0.0.0/0`.
4. Strong `POSTGRES_PASSWORD`, `restart: unless-stopped`, and swap/RAM headroom so Linux OOM-killer never kills Postgres.
5. Team discipline: **NEVER run `docker compose down -v`** in production!
6. Proper indexes & monitoring (`pg_stat_activity`, latency).

> **Key Insight:** Growing from 200 to 2,000 students does **NOT** automatically force migrating off Docker PostgreSQL. Actual scaling decisions depend on **concurrent queries, index health, RAM (`shared_buffers`), disk IOPS, and required RPO/RTO SLA**—not raw student count alone.

---

## C. Database Hosting & Scaling Options Compared

| Option | Complexity | Typical RPO / RTO | Availability | Cost | Best For |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Docker PG on App Server** | Low | Daily cron (`RPO ~24h`), ~20m restore | Single server | Lowest (\$0 extra) | Small / budget-conscious schools |
| **2. Dedicated PG Server / VM** | Medium | Custom cron/WAL (`15m–24h`) | Single DB node (isolates CPU/RAM) | Medium (+1 VM) | When app video/3D traffic shouldn't contend with DB RAM |
| **3. Managed PostgreSQL** *(AWS RDS, Azure PG, GCP Cloud SQL, DO Managed PG)* | **Low** | **PITR `RPO <5m`**, fast automated failover | High (Multi-AZ optional) | Higher (~\$15–\$100+/mo) | Medium/Large schools needing zero-ops PITR & compliance |
| **4. Streaming Read Replicas** | High | Asynchronous replica lag | Read scaling + manual/auto failover | 2× DB cost | Heavy report/scorecard analytics *(does NOT speed up writes!)* |
| **5. Pooling / Partitioning / Sharding** | Medium → Very High | — | Prevents connection exhaustion | Low (PgBouncer) → High | PgBouncer once >100 concurrent Uvicorn workers; partitioning/sharding only at multi-million-row/multi-school scale *(not justified for single school)* |

### Managed PostgreSQL Evaluation Notes
- **AWS RDS for PostgreSQL (`db.t4g.micro` / `db.t4g.small`):** Best balanced upgrade from EC2 Docker PG in the same AWS VPC—automated daily snapshots + transaction-log Point-in-Time Recovery (PITR) + 1-click Multi-AZ standby.
- **Amazon Aurora PostgreSQL:** Serverless/distributed storage for enterprise multi-thousand-QPS apps—**overkill and cost-prohibitive** for single-school ERP workloads.
- **DigitalOcean Managed PG / Azure Flexible Server / GCP Cloud SQL:** Excellent equivalents on those clouds; remember Cloud SQL & Azure require SSL mode (`sslmode=require`) and authorized VPC peering/firewall IPs.

### Why Read Replicas Don't Solve Everything
- Replicas offload `SELECT` traffic (dashboards, scorecards, attendance exports), but all `INSERT`/`UPDATE`/`DELETE` writes still hit the **single primary**.
- **PgBouncer** connection pooling + missing SQL index optimization solves 90% of real-world school bottlenecks before replicas are ever needed.

---

## D. Safe Zero-Data-Loss Migration Plan: Docker PG → Managed PostgreSQL

Do **not** delete `postgres_data` during migration—keep it intact as your instant rollback!

1. **Pre-Migration Assessment:** Check DB size & PostgreSQL major version (`16.x`):
   ```bash
   docker exec playschool-postgres psql -U playschool_user -d playschool_db -c "\l+"
   docker exec playschool-postgres psql -U playschool_user -d playschool_db -c "SELECT version();"
   ```
2. **Provision Target Managed DB:** Create PostgreSQL **16** instance in the same VPC/region as your app host. Restrict its inbound `5432` Security Group exclusively to your App Server's private IP / Security Group! Create database `playschool_db` and least-privilege role `playschool_user`.
3. **Schedule Brief Maintenance Window (5–15 min):** Stop `backend` (and `caddy` or show maintenance notice) so no writes occur during dump:
   ```bash
   docker compose stop backend
   ```
4. **Take Verified Clean Backup Dump:**
   ```bash
   docker exec playschool-postgres pg_dump -U playschool_user -d playschool_db -Fc -f /tmp/migration.dump
   docker cp playschool-postgres:/tmp/migration.dump ./migration.dump
   ```
   *(Also keep a plain compressed backup via `scripts/backup-postgres.sh`.)*
5. **Restore into Target Managed PostgreSQL:**
   ```bash
   pg_restore --no-owner --no-acl -h <MANAGED_HOST> -p 5432 -U playschool_user -d playschool_db migration.dump
   ```
   Verify counts & Alembic head version (`0015_email_otp_auth`):
   ```bash
   psql "postgresql://playschool_user:<PASS>@<MANAGED_HOST>:5432/playschool_db?sslmode=require" \
     -c "SELECT version_num FROM alembic_version; SELECT count(*) FROM users; SELECT count(*) FROM children;"
   ```
6. **Switch Connection String & Test:** Update `DATABASE_URL` in `.env` (pointing to `<MANAGED_HOST>:5432`), start `backend` alone (`docker compose --profile https up -d backend`), inspect `docker logs playschool-backend` and test login, OTP, fees, and scorecards!
7. **Rollback Procedure (If Anything Fails):** Revert `DATABASE_URL` in `.env` back to `postgres:5432` and restart `docker compose up -d`—original `postgres_data` is untouched.
8. **Post-Cutover Retention:** Retain local `postgres_data` volume stopped for **14–30 days** after verifying Managed DB automated backups & a test restore!

---

## E. Backup Retention, RPO & RTO Targets

| Target Class | RPO *(Max Data Loss)* | RTO *(Max Downtime)* | Recommended Setup |
| :--- | :--- | :--- | :--- |
| **Budget / Small School** | 24 hours | ~30 minutes | Nightly encrypted `pg_dump` + media tar → S3 (`backup-postgres.sh`) |
| **Standard Production** | ≤ 5 minutes | ≤ 15 minutes | Managed RDS/Cloud SQL automated snapshots + PITR + S3 extra weekly archive |

**Test Your Restores Monthly:** An untested backup is an unverified assumption. Spin up a scratch local Postgres container monthly and run `scripts/restore-postgres.sh` to confirm integrity.

---

## Related Documentation
- [deployment/backup-restore/README.md](./deployment/backup-restore/README.md)
- [05-DATABASE-DOCUMENTATION.md](./05-DATABASE-DOCUMENTATION.md)
- [08-SECURITY-AND-BACKUP.md](./08-SECURITY-AND-BACKUP.md)
