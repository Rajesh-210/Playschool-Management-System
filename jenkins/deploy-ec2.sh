#!/usr/bin/env bash
set -euo pipefail

: "${REPO_URL:?REPO_URL is required}"
BRANCH="${BRANCH:-main}"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/playschool-management-system}"

echo "==> Deploying branch '${BRANCH}' to ${DEPLOY_DIR}"

if [ ! -d "${DEPLOY_DIR}/.git" ]; then
  sudo mkdir -p "${DEPLOY_DIR}"
  sudo chown -R "$(whoami)":"$(id -gn)" "${DEPLOY_DIR}"
  git clone --branch "${BRANCH}" "${REPO_URL}" "${DEPLOY_DIR}"
fi

cd "${DEPLOY_DIR}"
git fetch origin "${BRANCH}"
git checkout "${BRANCH}"
git reset --hard "origin/${BRANCH}"

if [ ! -f .env ]; then
  echo "==> Creating initial .env from .env.example (update secrets in ${DEPLOY_DIR}/.env)"
  cp .env.example .env
fi

echo "==> Building and starting 3 Docker containers (postgres, backend, frontend)"
docker compose up --build -d --remove-orphans

echo "==> Waiting for /health check on port 3000"
for i in $(seq 1 12); do
  if curl -fsS http://localhost:3000/health; then
    echo ""
    echo "==> Deployment healthy!"
    docker compose ps
    docker image prune -f
    exit 0
  fi
  echo "Waiting for containers ($i/12)..."
  sleep 5
done

echo "==> Health check failed. Recent container logs:"
docker compose logs --tail=50
exit 1
