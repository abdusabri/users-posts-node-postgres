#!/usr/bin/env bash
set -euo pipefail

ENV_FILE=${MONGO_ENV_FILE:-docker/mongodb.env}

if [ ! -f "$ENV_FILE" ]; then
  echo "MongoDB env file not found at $ENV_FILE"
  echo "Copy docker/mongodb.env.example to $ENV_FILE and update the values"
  exit 1
fi

set -a
source "$ENV_FILE"
set +a
  NETWORK_NAME=${MONGO_NETWORK_NAME:-users-posts-net}

: "${MONGO_INITDB_ROOT_USERNAME:?MONGO_INITDB_ROOT_USERNAME is required}"
: "${MONGO_INITDB_ROOT_PASSWORD:?MONGO_INITDB_ROOT_PASSWORD is required}"

CONTAINER_NAME=${MONGO_CONTAINER_NAME:-my-mongodb}
PORT_MAPPING=${MONGO_PORT:-27017}
IMAGE=${MONGO_IMAGE:-mongo:latest}
DATA_VOLUME=${MONGO_DATA_VOLUME:-abdu-mongodb-data}
  docker network create "$NETWORK_NAME" >/dev/null 2>&1 || true

NETWORK_NAME=${MONGO_NETWORK_NAME:-users-posts-net}

if docker ps -a --format '{{.Names}}' | grep -Eq "^${CONTAINER_NAME}$"; then
  docker rm -f "$CONTAINER_NAME" >/dev/null
fi

    --network "$NETWORK_NAME" \
docker volume create "$DATA_VOLUME" >/dev/null 2>&1 || true
docker network create "$NETWORK_NAME" >/dev/null 2>&1 || true

docker run -d \
  -p "${PORT_MAPPING}:27017" \
  -e MONGO_INITDB_ROOT_USERNAME="$MONGO_INITDB_ROOT_USERNAME" \
  -e MONGO_INITDB_ROOT_PASSWORD="$MONGO_INITDB_ROOT_PASSWORD" \
  --name "$CONTAINER_NAME" \
  --network "$NETWORK_NAME" \
  -v "${DATA_VOLUME}:/data/db" \
  "$IMAGE"
