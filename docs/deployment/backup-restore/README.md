# PostgreSQL & Media Backup / Restore Runbook

Verified scripts in repository: [../../../scripts/backup-postgres.sh](../../../scripts/backup-postgres.sh) & [../../../scripts/restore-postgres.sh](../../../scripts/restore-postgres.sh).

## 1. Take Immediate Database Backup
```bash
chmod +x scripts/backup-postgres.sh scripts/restore-postgres.sh
S3_BACKUP_BUCKET=your-school-backups ./scripts/backup-postgres.sh
```
Outputs compressed SQL dump to `/var/backups/playschool/playschool_YYYYMMDD_HHMMSS.sql.gz` and uploads with AES-256 server-side encryption to `s3://<BUCKET>/playschool-backups/`.

## 2. Archive Uploaded Media Volume (`media_uploads`)
```bash
docker run --rm -v playschool_media_uploads:/data:ro -v /var/backups/playschool:/backup alpine \
  tar czf /backup/media_$(date -u +%Y%m%d_%H%M%S).tar.gz -C /data .
```

## 3. Restore Database Dump
```bash
# Stop backend briefly while restoring so active writes don't collide
docker compose stop backend
./scripts/restore-postgres.sh /var/backups/playschool/playschool_YYYYMMDD_HHMMSS.sql.gz
docker compose --profile https up -d backend
```

## 4. Clean Reset to Fresh School State (Destructive!)
Wipes demo/sample data while keeping 1 `ADMIN` user + 9 classrooms + `2026-27` Academic Year:
```bash
docker exec playschool-backend python -m app.reset_db
```
