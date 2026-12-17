# AWS EC2 Deployment Quick Runbook

See full guide: [../../11-DEPLOYMENT-AWS-EC2.md](../../11-DEPLOYMENT-AWS-EC2.md) · CI/CD details: [../../../jenkins/README.md](../../../jenkins/README.md)

## EC2 Launch & Jenkins Host Checklist
1. Launch Ubuntu 24.04 (`t3.small`+, 40 GB `gp3` EBS) + attach Elastic IP + IAM Role (`s3:PutObject` for backups).
2. Security Group: `22` (My IP), `80` & `443` (`0.0.0.0/0`), `8080` (My IP / Webhook); keep `5432` & `8000` closed externally.
3. Add 2 GB swap, install Docker + Compose v2 + Jenkins, `sudo usermod -aG docker jenkins && sudo systemctl restart jenkins`.
4. Configure `.env` directly on EC2 (`sudo -u jenkins nano /var/lib/jenkins/workspace/<job>/.env`) with `APP_DOMAIN=<EIP>.sslip.io`, `CORS_ORIGINS`, `PUBLIC_APP_URL`, `SEED_ON_STARTUP=false`, and `SMTP_*`.
5. Run Jenkins **Build with Parameters** (`DEPLOY_TARGET=local`, `ENABLE_HTTPS=true`, `RUN_SECURITY_SCAN=true`).
