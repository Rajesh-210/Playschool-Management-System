# SSL / HTTPS Certificate & Custom Domain Guide (Caddy + Let's Encrypt)

The repository ships with automatic, free HTTPS via **Caddy 2** ([../../../deploy/Caddyfile](../../../deploy/Caddyfile)):
```caddyfile
{$APP_DOMAIN:3.80.75.215.sslip.io} {
    encode gzip
    reverse_proxy frontend:80
}
```
Let's Encrypt certificates are provisioned and auto-renewed inside the `caddy_data` Docker volume.

---

## 1. Free Domainless HTTPS with `sslip.io`
- `sslip.io` resolves `<PUBLIC-IP>.sslip.io` directly back to `<PUBLIC-IP>` at zero cost.
- Set in `.env`:
  ```env
  APP_DOMAIN=<YOUR-PUBLIC-IP>.sslip.io
  PUBLIC_APP_URL=https://<YOUR-PUBLIC-IP>.sslip.io
  CORS_ORIGINS=https://<YOUR-PUBLIC-IP>.sslip.io,http://localhost:3000,http://localhost:5173
  ```
- Open inbound firewall / Security Group ports **`80` and `443`** from `0.0.0.0/0` (Let's Encrypt HTTP-01 verification uses port `80`).
- Start Caddy: `docker compose --profile https up -d`.

---

## 2. Custom Domain HTTPS (e.g., `www.yourschool.com`)

### Step 1: Assign a Static Public IP (AWS Elastic IP)
Before pointing DNS records, attach an **Elastic IP** to your EC2 instance (or confirm your VPS/physical server has a static public IPv4) so restarts never change the IP.

### Step 2: Configure DNS Records at Your Domain Registrar
In **Route 53**, **GoDaddy**, **Cloudflare**, **Namecheap**, or **Hostinger** → **DNS Management**, create:

| Type | Name / Host | Value / Target | TTL |
| :--- | :--- | :--- | :--- |
| **`A`** | `www` *(for `www.yourschool.com`)* | `<YOUR-STATIC-PUBLIC-IP>` | `300` |
| **`A`** | `@` *(optional, for root `yourschool.com`)* | `<YOUR-STATIC-PUBLIC-IP>` | `300` |

> **Cloudflare Tip:** Leave Proxy set to **DNS only (Grey cloud)** until Caddy issues your first Let's Encrypt certificate cleanly, preventing Flexible SSL redirect loops.

Verify DNS propagation from your workstation or server before proceeding:
```bash
nslookup www.yourschool.com
```

### Step 3: Verify Inbound Firewall / Security Group Ports
Confirm **`80/tcp`** and **`443/tcp`** are open from `0.0.0.0/0` in AWS Security Groups (and Ubuntu `ufw` if enabled).

### Step 4: Update `.env` on Your Server
Open `.env` with `jenkins` ownership (when deployed via Jenkins):
```bash
sudo -u jenkins nano /var/lib/jenkins/workspace/<YOUR_JOB_FOLDER>/.env
```
Update:
```env
APP_DOMAIN=www.yourschool.com
PUBLIC_APP_URL=https://www.yourschool.com
CORS_ORIGINS=https://www.yourschool.com,http://localhost:3000,http://localhost:5173
```
*(Setting `PUBLIC_APP_URL` also ensures school logo URLs in outgoing **Email OTP** emails use your HTTPS domain.)*

### Step 5: Restart Caddy & Backend to Issue the Certificate
```bash
cd /var/lib/jenkins/workspace/<YOUR_JOB_FOLDER>
docker compose --profile https up -d caddy backend
docker logs playschool-caddy --tail 40
```
Wait ~10–20 seconds for Caddy to obtain the TLS certificate, then browse to **`https://www.yourschool.com`**.

---

## 3. Optional: Redirect Apex Root Domain (`yourschool.com` → `www.yourschool.com`)

By default, [../../../deploy/Caddyfile](../../../deploy/Caddyfile) serves the single hostname set in `APP_DOMAIN`. If parents may visit the bare root domain without `www.`, update `deploy/Caddyfile` in Git:
```caddyfile
yourschool.com {
    redir https://www.yourschool.com{uri} permanent
}

{$APP_DOMAIN:www.yourschool.com} {
    encode gzip
    reverse_proxy frontend:80
}
```
Also include `https://yourschool.com` in `CORS_ORIGINS` if needed, then redeploy (`docker compose --profile https up -d caddy backend`).
