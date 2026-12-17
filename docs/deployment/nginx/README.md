# Nginx Configuration Guide

## 1. Built-In Frontend Container Nginx ([../../../frontend/nginx.conf](../../../frontend/nginx.conf))
Serves the compiled Vite React bundle on container port `80` (`Host :3000`):
- `client_max_body_size 100M;` supports activity video/photo uploads up to 100 MB.
- Proxies `/api/` → `http://backend:8000/api/` and `/health` → `http://backend:8000/health` with `X-Real-IP` and `X-Forwarded-For` headers (used by FastAPI rate limiters & audit logs!).
- Uses `try_files $uri $uri/ /index.html;` for SPA routing and injects security headers (`nosniff`, `SAMEORIGIN`, `strict-origin-when-cross-origin`).

## 2. Optional Host-Level Nginx Reverse Proxy (If Not Using Caddy)
Use only if you terminate TLS directly on host Nginx (e.g., corporate Certbot or commercial `.crt` certificate):
```nginx
server {
    listen 443 ssl http2;
    server_name portal.yourschool.in;

    ssl_certificate     /etc/letsencrypt/live/portal.yourschool.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/portal.yourschool.in/privkey.pem;
    client_max_body_size 100M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
If using host Nginx instead of Caddy, run without `--profile https` (`docker compose up -d`).
