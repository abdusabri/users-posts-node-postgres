#!/usr/bin/env bash
set -euo pipefail

ENV_FILE=${POSTGRES_ENV_FILE:-docker/postgres.env}

if [ ! -f "$ENV_FILE" ]; then
  echo "PostgreSQL env file not found at $ENV_FILE"
  echo "Copy docker/postgres.env.example to $ENV_FILE and update the values"
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}"

NETWORK_NAME=${POSTGRES_NETWORK_NAME:-users-posts-net}
CONTAINER_NAME=${POSTGRES_CONTAINER_NAME:-users-posts-postgres}
PORT_MAPPING=${POSTGRES_PORT:-5432}
IMAGE=${POSTGRES_IMAGE:-postgres:18}
DATA_VOLUME=${POSTGRES_DATA_VOLUME:-abdu-postgres-data}
POSTGRES_USER=${POSTGRES_USER:-postgres}
POSTGRES_DB=${POSTGRES_DB:-users}

docker volume create "$DATA_VOLUME" >/dev/null 2>&1 || true
docker network create "$NETWORK_NAME" >/dev/null 2>&1 || true

if docker ps -a --format '{{.Names}}' | grep -Eq "^${CONTAINER_NAME}$"; then
  docker rm -f "$CONTAINER_NAME" >/dev/null
fi

docker run -d \
  -p "${PORT_MAPPING}:5432" \
  -e POSTGRES_USER="$POSTGRES_USER" \
  -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
  -e POSTGRES_DB="$POSTGRES_DB" \
  --name "$CONTAINER_NAME" \
  --network "$NETWORK_NAME" \
  -v "${DATA_VOLUME}:/var/lib/postgresql" \
  "$IMAGE"

echo "PostgreSQL is starting in container $CONTAINER_NAME on port $PORT_MAPPING"