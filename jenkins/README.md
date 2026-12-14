# Jenkins CI/CD Setup Guide (Playschool Management System)

The root [Jenkinsfile](../Jenkinsfile) runs a full CI/CD pipeline for the 3-container Playschool app:
1. **Checkout** source from Git
2. **Validate** `docker-compose.yml` (`docker compose config -q`)
3. **Build & Test Backend** (`backend/Dockerfile` + `pytest -v` inside the built Python image)
4. **Build Frontend** (`frontend/Dockerfile` — runs `tsc -b` + `vite build` + Nginx packaging)
5. **Deploy** to AWS EC2 via SSH ([deploy-ec2.sh](./deploy-ec2.sh)) or locally on the Jenkins host

---

## Option 1: Run Jenkins Using Docker (Recommended)

From the `jenkins/` directory on a Linux/EC2 host with Docker installed:

```bash
cd jenkins
docker compose -f docker-compose.jenkins.yml up --build -d
```

1. Get the initial Jenkins admin password:
   ```bash
   docker exec playschool-jenkins cat /var/jenkins_home/secrets/initialAdminPassword
   ```
2. Open `http://<JENKINS-HOST-IP>:8080` in your browser (ensure EC2 Security Group allows port `8080`).
3. Choose **Install suggested plugins**, then create your admin user.

---

## Option 2: Install Jenkins Directly on Ubuntu EC2

```bash
sudo apt-get update && sudo apt-get install -y fontconfig openjdk-17-jre docker.io docker-compose-v2 git
sudo wget -O /usr/share/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt-get update && sudo apt-get install -y jenkins
sudo usermod -aG docker jenkins
sudo systemctl enable --now jenkins docker
sudo systemctl restart jenkins
```

---

## Configure Jenkins (Same EC2 Instance as Docker — Default)

Since you already have Docker and Jenkins running on the same EC2 instance, `DEPLOY_TARGET` defaults to `local` in [Jenkinsfile](../Jenkinsfile)—**no SSH credentials or extra plugins are needed**.

1. **Grant Jenkins access to Docker** (one-time on the EC2 host):
   ```bash
   sudo usermod -aG docker jenkins
   sudo systemctl restart jenkins
   ```
2. **Verify EC2 Security Group ports:**
   - `8080` — Jenkins UI & GitHub Webhook
   - `3000` — Playschool Web App
   - `8000` — FastAPI Swagger Docs (optional)

## Optional: Remote EC2 Deployment via SSH (`DEPLOY_TARGET=ssh-ec2`)

1. **Install Required Plugin:**
   - Go to **Manage Jenkins → Plugins → Available plugins**
   - Install **SSH Agent** (`ssh-agent`) (Git and Pipeline are included with suggested plugins).

2. **Add EC2 SSH Key Credential** (only needed for `DEPLOY_TARGET=ssh-ec2`):
   - Go to **Manage Jenkins → Credentials → System → Global credentials → Add Credentials**
   - **Kind:** `SSH Username with private key`
   - **ID:** `ec2-ssh-key` *(must match `SSH_CREDENTIAL_ID` in `Jenkinsfile`)*
   - **Username:** `ubuntu` *(or `ec2-user` for Amazon Linux)*
   - **Private Key:** Paste your AWS EC2 `.pem` private key.

---

## Create the Jenkins Pipeline Job

1. Click **New Item → Pipeline** (name it `playschool-management-system`).
2. Under **Build Triggers**, optionally check **GitHub hook trigger for GITScm polling** (and add `http://<JENKINS-IP>:8080/github-webhook/` in your GitHub repo **Settings → Webhooks**).
3. Under **Pipeline**:
   - **Definition:** `Pipeline script from SCM`
   - **SCM:** `Git`
   - **Repository URL:** Your Git repository URL
   - **Branch Specifier:** `*/main`
   - **Script Path:** `Jenkinsfile`
4. Click **Save**, then click **Build with Parameters**:
   - `DEPLOY_TARGET`:
     - `ssh-ec2` — tests + builds + deploys via SSH to `EC2_HOST`
     - `local` — tests + builds + deploys directly on the Jenkins EC2 host
     - `skip` — runs CI build & `pytest` checks only
   - `EC2_HOST`: Public IP or DNS of your target AWS EC2 instance (when using `ssh-ec2`).
