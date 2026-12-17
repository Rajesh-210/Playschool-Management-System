# Jenkins CI/CD & GitHub Webhook Setup Guide

The root [Jenkinsfile](../Jenkinsfile) runs a full automated CI/CD pipeline for the Playschool stack:
1. **Checkout** source from Git (`main` branch)
2. **Validate** `docker-compose.yml` (`docker compose config -q`)
3. **Build & Test Backend** (`backend/Dockerfile` + `ruff check app tests && pytest -v` inside the built Python image)
4. **Build Frontend** (`frontend/Dockerfile` — runs `tsc -b && vite build` + Nginx packaging)
5. **Trivy Vulnerability Scan** (`aquasec/trivy:latest` on backend & frontend images)
6. **Deploy Locally on EC2 Host** (`docker compose --profile https up --build -d --remove-orphans`, health check on `http://localhost:3000/health`, and optional one-time `RESET_CLEAN_DB`)

---

## 1. Option A: Install Jenkins Directly on Ubuntu EC2 *(Default)*

Run on your EC2 host (alongside Docker):
```bash
sudo apt-get update && sudo apt-get install -y fontconfig openjdk-17-jre docker.io docker-compose-v2 git
sudo wget -O /usr/share/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt-get update && sudo apt-get install -y jenkins
sudo usermod -aG docker jenkins
sudo systemctl enable --now jenkins docker
sudo systemctl restart jenkins
```

### Option B: Run Jenkins Using Docker
From `jenkins/` on a host with Docker installed:
```bash
cd jenkins
docker compose -f docker-compose.jenkins.yml up --build -d
docker exec playschool-jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

---

## 2. Configure Jenkins & EC2 Ports

1. Open `http://<EC2-PUBLIC-IP>:8080`, finish setup with **Install suggested plugins** (includes Git, Pipeline, and **GitHub plugin**), and create your Jenkins admin user.
2. Under **Manage Jenkins → Security**, ensure anonymous users have **no** read/admin permissions (Jenkins login required).
3. Check **EC2 Security Group Inbound Ports:**
   - `80` & `443` — Public HTTPS web app (`0.0.0.0/0`)
   - `8080` — Jenkins UI & GitHub Webhook (`0.0.0.0/0` or GitHub `hooks` CIDRs from `https://api.github.com/meta` + your Admin IP)
   - `3000` *(optional fallback)*, `9090` / `3001` *(optional monitoring — Admin IP only)*

---

## 3. Create the Jenkins Pipeline Job

1. In Jenkins, click **New Item → Pipeline** (e.g., name it `School-CI-CD`).
2. Under **Triggers / Build Triggers**, check:
   - **`GitHub hook trigger for GITScm polling`**
3. Under **Pipeline**:
   - **Definition:** `Pipeline script from SCM`
   - **SCM:** `Git`
   - **Repository URL:** `https://github.com/<YOUR-USERNAME>/<YOUR-REPO>.git`
   - **Branch Specifier:** `*/main`
   - **Script Path:** `Jenkinsfile`
4. Click **Save**.
5. **Important First-Run Step:** Click **Build with Parameters** and run one manual build once (`DEPLOY_TARGET=local`, `RUN_SECURITY_SCAN=true`, `ENABLE_HTTPS=true`, `RESET_CLEAN_DB=false`). Jenkins must complete an initial checkout before GitHub webhooks can match the repository URL and branch!

---

## 4. Configure Automatic GitHub Webhook Triggers

Instead of clicking **Build Now** after every `git push`, connect GitHub directly to Jenkins:

### Step 1: Verify Jenkins Security & EC2 Port `8080`
- Confirm port **`8080`** allows incoming TCP traffic from GitHub's webhook servers in your AWS EC2 Security Group (otherwise GitHub delivery times out).

### Step 2: Add Webhook in GitHub Repository
1. Open your GitHub repository → **Settings → Webhooks → Add webhook**.
2. Fill these exact values:
   - **Payload URL:**
     ```text
     http://<EC2-PUBLIC-IP>:8080/github-webhook/
     ```
     *(Keep the trailing `/` after `github-webhook/` — without it, Jenkins returns `302`/`404` and GitHub rejects the delivery!)*
   - **Content type:** `application/json`
   - **Secret:** *(Leave blank unless you also set a matching Secret Text credential under **Manage Jenkins → System → GitHub → GitHub Servers → Shared secret**.)*
   - **Which events would you like to trigger this webhook?** Select **`Just the push event`**.
   - **Active:** Checked.
3. Click **Add webhook**.

### Step 3: Verify Webhook Works
1. In GitHub **Settings → Webhooks**, click your webhook → **Recent Deliveries**:
   - The initial `ping` request should show a green checkmark (`200 OK`).
2. Test with any commit + `git push origin main`:
   - Within ~5–10 seconds, open your Jenkins job → **GitHub Hook Log** (left menu) to confirm Jenkins received the push and automatically started a new build!

### Webhook Troubleshooting
| Symptom in GitHub Deliveries | Cause | Fix |
| :--- | :--- | :--- |
| **Timed out / Failed to connect** | Port `8080` blocked in EC2 Security Group | Open inbound TCP `8080` for GitHub `hooks` IPs (or `0.0.0.0/0` with strong Jenkins login) |
| **`302` or `404` response** | Missing trailing slash in Payload URL | Change URL to end with `/github-webhook/` |
| **Ping `200 OK`, but push doesn't trigger build** | Checkbox missing or zero prior builds | Check **`GitHub hook trigger for GITScm polling`** in job config and run 1 manual build first |

---

## 5. Jenkins Workspace `.env` Note

Remember from [Jenkinsfile](../Jenkinsfile): Jenkins only copies `.env.example` → `.env` if `.env` does **not** already exist. Manage production secrets (`POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, `APP_DOMAIN`, `PUBLIC_APP_URL`, `CORS_ORIGINS`, `SMTP_*`) directly in `/var/lib/jenkins/workspace/<JOB_NAME>/.env` owned by `jenkins:jenkins` (`sudo -u jenkins nano ...`).
