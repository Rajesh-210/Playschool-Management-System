# SSL / HTTPS Certificate Guide (Caddy + Let's Encrypt + `sslip.io`)

The repository ships with automatic, free HTTPS via **Caddy 2** ([../../../deploy/Caddyfile](../../../deploy/Caddyfile)):
```caddyfile
{$APP_DOMAIN:3.80.75.215.sslip.io} {
    encode gzip
    reverse_proxy frontend:80
}
```

## 1. Free Domainless HTTPS with `sslip.io`
- `sslip.io` resolves `<PUBLIC-IP>.sslip.io` directly back to `<PUBLIC-IP>` at zero cost.
- Set `APP_DOMAIN=<YOUR-PUBLIC-IP>.sslip.io` and `CORS_ORIGINS=https://<YOUR-PUBLIC-IP>.sslip.io` in `.env`.
- Ensure inbound ports **`80` and `443`** are open from `0.0.0.0/0` (Let's Encrypt HTTP-01 verification uses port 80).
- Start Caddy: `docker compose --profile https up -d`.

## 2. Custom Domain HTTPS (Recommended for Schools)
1. Add DNS `A` record (`portal.yourschool.in` → your server Public/Elastic IP).
2. Update `.env`:
   ```env
   APP_DOMAIN=portal.yourschool.in
   PUBLIC_APP_URL=https://portal.yourschool.in
   CORS_ORIGINS=https://portal.yourschool.in
   ```
3. Restart Caddy & Backend: `docker compose --profile https up -d caddy backend`.
Certificates auto-renew inside the `caddy_data` volume.
