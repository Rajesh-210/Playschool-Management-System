#!/usr/bin/env bash
set -euo pipefail

# Clears all demo/sample students, parents, teachers, attendance, logs, fees, leaves, and enquiries
# while preserving the Admin login and the 9 classroom standards (Playgroup - 5th Std).
CONTAINER_NAME="${BACKEND_CONTAINER:-playschool-backend}"

echo "==> Resetting database inside '${CONTAINER_NAME}' to a clean fresh school state..."
docker exec "${CONTAINER_NAME}" python -m app.reset_db
echo "==> Done! You can now log in as Admin and add real teachers, parents, and students one by one."
