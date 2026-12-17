# PostgreSQL & Media Backup / Restore Practical Runbook

Verified scripts in repository: [../../../scripts/backup-postgres.sh](../../../scripts/backup-postgres.sh) & [../../../scripts/restore-postgres.sh](../../../scripts/restore-postgres.sh).

> **Container Defaults:** Container `playschool-postgres`, DB User `playschool_user` *(override with `POSTGRES_USER`)*, Database `playschool_db` *(override with `POSTGRES_DB`)*, Local Retention `7` days *(override with `RETENTION_DAYS`)*.

---

## 1. Method A: Instant Manual Backup & Download to Laptop

Run these commands over SSH on your Ubuntu / EC2 host:

1. **Create the local backup directory and make the helper scripts executable:**
   ```bash
   sudo mkdir -p /var/backups/playschool
   sudo chown "$USER:$USER" /var/backups/playschool
   cd /var/lib/jenkins/workspace/<YOUR_JENKINS_JOB_FOLDER>   # e.g., School-CI-CD or /opt/playschool
   sudo chmod +x scripts/backup-postgres.sh scripts/restore-postgres.sh
   ```

2. **Run a backup immediately:**
   ```bash
   ./scripts/backup-postgres.sh
   ```
   Output example:
   ```text
   ==> Dumping PostgreSQL database 'playschool_db' from container 'playschool-postgres'...
   ==> Saved local backup: /var/backups/playschool/playschool_YYYYMMDD_HHMMSS.sql.gz
   ```

3. **Optional — Copy the backup to your Windows laptop (run in Windows PowerShell):**
   ```powershell
   scp -i C:\path\to\your-key.pem ubuntu@<SERVER-PUBLIC-IP>:/var/backups/playschool/playschool_*.sql.gz .\
   ```
   Downloading a copy off-server protects you if the EC2 instance or local disk is ever terminated.

---

## 2. Method B: Automated Daily Backup to AWS S3 *(Recommended)*

1. **Create a Private S3 Bucket** in AWS Console (e.g., `<your-school-backups-bucket>`, keep **Block All Public Access = ON**).
2. **Attach an IAM Role to Your EC2 Instance:**
   - AWS Console → **IAM → Roles → Create role → AWS service → EC2**.
   - Attach an S3 policy allowing `s3:PutObject`, `s3:GetObject`, and `s3:ListBucket` on `arn:aws:s3:::<your-school-backups-bucket>/*`.
   - Go to **EC2 → Actions → Security → Modify IAM role** and attach the role.
3. **Install AWS CLI on EC2 and test one encrypted upload (`AES256`):**
   ```bash
   sudo apt-get update && sudo apt-get install -y awscli
   S3_BACKUP_BUCKET=<your-school-backups-bucket> \
     /var/lib/jenkins/workspace/<YOUR_JENKINS_JOB_FOLDER>/scripts/backup-postgres.sh
   aws s3 ls s3://<your-school-backups-bucket>/playschool-backups/
   ```
4. **Schedule nightly automated backups at 2:00 AM UTC:**
   ```bash
   sudo crontab -e
   ```
   Add at the bottom:
   ```cron
   0 2 * * * S3_BACKUP_BUCKET=<your-school-backups-bucket> /var/lib/jenkins/workspace/<YOUR_JENKINS_JOB_FOLDER>/scripts/backup-postgres.sh >> /var/log/playschool-backup.log 2>&1
   ```
   Verify recent cron logs anytime: `tail -n 30 /var/log/playschool-backup.log`.

---

## 3. Back Up Uploaded Photos & Videos (`playschool_media_uploads`)

`backup-postgres.sh` backs up the **PostgreSQL database only**. Uploaded activity photos, videos, and creator portrait files live inside Docker volume `playschool_media_uploads` (mounted at `/app/uploads`). Back them up alongside the DB:

```bash
docker run --rm -v playschool_media_uploads:/data:ro -v /var/backups/playschool:/backup alpine \
  tar czf /backup/media_$(date -u +%Y%m%d_%H%M%S).tar.gz -C /data .

aws s3 sync /var/backups/playschool/ s3://<your-school-backups-bucket>/archives/ --sse AES256
```

---

## 4. Restore Database & Media on Current or Fresh EC2 Server

### A. Restore PostgreSQL Dump
```bash
# If restoring on a fresh server, download the latest snapshot from S3 first:
# aws s3 cp s3://<your-school-backups-bucket>/playschool-backups/playschool_YYYYMMDD_HHMMSS.sql.gz /tmp/

cd /var/lib/jenkins/workspace/<YOUR_JENKINS_JOB_FOLDER>
docker compose stop backend
./scripts/restore-postgres.sh /var/backups/playschool/playschool_YYYYMMDD_HHMMSS.sql.gz
docker compose --profile https up -d backend
```

### B. Restore Uploaded Media Volume *(If Migrating to a New Server)*
```bash
docker run --rm -v playschool_media_uploads:/data -v /var/backups/playschool:/backup alpine \
  tar xzf /backup/media_YYYYMMDD_HHMMSS.tar.gz -C /data
```

---

## 5. Clean Reset to Fresh School State *(Destructive!)*

Wipes all demo/sample students, parents, teachers, fees, marks, and activities while preserving 1 `ADMIN` account (`admin@eduvedha.edu`), 9 default classrooms, and the `2026-27` Academic Year:
```bash
docker exec playschool-backend python -m app.reset_db
```
*(Always run `./scripts/backup-postgres.sh` right before a clean reset if you might ever need existing data back.)*
