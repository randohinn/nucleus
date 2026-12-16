#!/usr/bin/env bash

# Safely replace an existing SQLite-backed Nucleus container without deleting
# or recreating its database. Run from any directory; paths default to the
# repository config and ~/nucleus-data.
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_FILE="${NUCLEUS_CONFIG:-$ROOT_DIR/config.js}"
DATA_DIR="${NUCLEUS_DATA_DIR:-$HOME/nucleus-data}"
DB_FILE="$DATA_DIR/nucleus.sqlite"
IMAGE="${NUCLEUS_IMAGE:-nucleus:latest}"
CONTAINER="${NUCLEUS_CONTAINER:-nucleus}"
NETWORK="${NUCLEUS_NETWORK:-my-internal-network}"
HOST_PORT="${NUCLEUS_HOST_PORT:-8080}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_FILE="$DATA_DIR/nucleus-pre-deploy-$TIMESTAMP.sqlite"
OLD_CONTAINER="$CONTAINER-pre-deploy-$TIMESTAMP"

ORIGINAL_EXISTS=0
ORIGINAL_RUNNING=0
RENAMED=0
SUCCESS=0

log() {
  printf '\n==> %s\n' "$*"
}

restore_container() {
  local exit_code=$?
  trap - EXIT

  if [[ $exit_code -ne 0 && $SUCCESS -eq 0 ]]; then
    printf '\nDeployment failed. The database has not been removed or restored.\n' >&2
    if [[ -f "$BACKUP_FILE" ]]; then
      printf 'Database backup: %s\n' "$BACKUP_FILE" >&2
    fi

    if [[ $RENAMED -eq 1 ]]; then
      printf 'Restoring the previous container...\n' >&2
      if docker container inspect "$CONTAINER" >/dev/null 2>&1; then
        docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
      fi
      docker rename "$OLD_CONTAINER" "$CONTAINER" || true
      if [[ $ORIGINAL_RUNNING -eq 1 ]]; then
        docker start "$CONTAINER" >/dev/null || true
      fi
    elif [[ $ORIGINAL_EXISTS -eq 1 && $ORIGINAL_RUNNING -eq 1 ]]; then
      printf 'Restarting the previous container...\n' >&2
      docker start "$CONTAINER" >/dev/null 2>&1 || true
    fi
  fi

  exit "$exit_code"
}
trap restore_container EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

command -v docker >/dev/null 2>&1 || {
  echo 'Docker is required.' >&2
  exit 1
}
if [[ ${EUID} -eq 0 && -n "${SUDO_USER:-}" ]]; then
  echo 'Run this script without sudo so it uses your normal home directory and configuration.' >&2
  echo 'The database backup is written through Docker and does not require sudo.' >&2
  exit 1
fi
[[ -f "$CONFIG_FILE" ]] || {
  echo "Config not found: $CONFIG_FILE" >&2
  exit 1
}
[[ -s "$DB_FILE" ]] || {
  echo "Existing database not found or empty: $DB_FILE" >&2
  echo 'Refusing to let Nucleus initialize a replacement database.' >&2
  exit 1
}
docker network inspect "$NETWORK" >/dev/null 2>&1 || {
  echo "Docker network not found: $NETWORK" >&2
  exit 1
}

log "Building $IMAGE without stopping the current container"
docker build -t "$IMAGE" "$ROOT_DIR"

log 'Verifying the Nucleus database configuration'
docker run --rm \
  --entrypoint node \
  -v "$CONFIG_FILE:/data/config.js:ro" \
  "$IMAGE" -e '
const config = require("/data/config.js");
if (config.dbStrategy !== "sequelize" || !config.sequelize || config.sequelize.dialect !== "sqlite") {
  throw new Error("safe-deploy requires the existing Sequelize SQLite configuration");
}
if (config.sequelize.storage !== "/data/nucleus.sqlite") {
  throw new Error("sequelize.storage must be exactly /data/nucleus.sqlite");
}
if (config.port !== 8080) {
  throw new Error("config.port must be 8080 to match the container port mapping");
}
console.log("Config verified: /data/nucleus.sqlite");
'

log 'Verifying database backup access'
docker run --rm \
  --entrypoint node \
  -v "$DATA_DIR:/data" \
  "$IMAGE" -e '
const fs = require("fs");
const testFile = `/data/.nucleus-deploy-check-${process.pid}-${Date.now()}`;
fs.writeFileSync(testFile, "");
fs.unlinkSync(testFile);
console.log("Database backup directory is writable");
'

app_count() {
  docker run --rm \
    --entrypoint node \
    -v "$DATA_DIR:/data:ro" \
    "$IMAGE" -e '
const sqlite3 = require("sqlite3");
const db = new sqlite3.Database("/data/nucleus.sqlite", sqlite3.OPEN_READONLY);
db.get("SELECT COUNT(*) AS count FROM Apps", (err, row) => {
  if (err) throw err;
  console.log(row.count);
  db.close();
});
'
}

log 'Counting existing applications before deployment'
BEFORE_COUNT="$(app_count)"
printf 'Applications before: %s\n' "$BEFORE_COUNT"

CONTAINER_ENV=()
if docker container inspect "$CONTAINER" >/dev/null 2>&1; then
  ORIGINAL_EXISTS=1
  if [[ "$(docker inspect --format '{{.State.Running}}' "$CONTAINER")" == 'true' ]]; then
    ORIGINAL_RUNNING=1
  fi
  while IFS= read -r entry; do
    CONTAINER_ENV+=("$entry")
  done < <(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$CONTAINER")
fi

container_env() {
  local name="$1"
  local entry
  for entry in "${CONTAINER_ENV[@]}"; do
    if [[ "$entry" == "$name="* ]]; then
      printf '%s' "${entry#*=}"
      return 0
    fi
  done
  return 1
}

S3_BUCKET_VALUE="${S3_BUCKET_NAME:-nucleus}"
AWS_ACCESS_VALUE="${AWS_ACCESS_KEY_ID-}"
AWS_SECRET_VALUE="${AWS_SECRET_ACCESS_KEY-}"
AWS_SESSION_VALUE="${AWS_SESSION_TOKEN-}"
AWS_REGION_VALUE="${AWS_REGION:-garage}"
DEBUG_VALUE="${DEBUG:-nucleus*}"

if [[ $ORIGINAL_EXISTS -eq 1 ]]; then
  [[ -n ${S3_BUCKET_NAME+x} ]] || S3_BUCKET_VALUE="$(container_env S3_BUCKET_NAME || true)"
  [[ -n ${AWS_ACCESS_KEY_ID+x} ]] || AWS_ACCESS_VALUE="$(container_env AWS_ACCESS_KEY_ID || true)"
  [[ -n ${AWS_SECRET_ACCESS_KEY+x} ]] || AWS_SECRET_VALUE="$(container_env AWS_SECRET_ACCESS_KEY || true)"
  [[ -n ${AWS_SESSION_TOKEN+x} ]] || AWS_SESSION_VALUE="$(container_env AWS_SESSION_TOKEN || true)"
  [[ -n ${AWS_REGION+x} ]] || AWS_REGION_VALUE="$(container_env AWS_REGION || true)"
  [[ -n ${DEBUG+x} ]] || DEBUG_VALUE="$(container_env DEBUG || true)"
fi

ENV_ARGS=(
  -e "S3_BUCKET_NAME=$S3_BUCKET_VALUE"
  -e "AWS_ACCESS_KEY_ID=$AWS_ACCESS_VALUE"
  -e "AWS_SECRET_ACCESS_KEY=$AWS_SECRET_VALUE"
  -e "AWS_SESSION_TOKEN=$AWS_SESSION_VALUE"
  -e "AWS_REGION=$AWS_REGION_VALUE"
  -e "DEBUG=$DEBUG_VALUE"
)

log 'Checking file storage before stopping Nucleus'
docker run --rm \
  --network "$NETWORK" \
  --entrypoint node \
  "${ENV_ARGS[@]}" \
  -v "$CONFIG_FILE:/data/config.js:ro" \
  "$IMAGE" -e '
const config = require("/data/config.js");
if (config.fileStrategy !== "s3") {
  console.log("Local file storage does not require an S3 preflight check");
} else if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
  throw new Error("S3 credentials are missing. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY before deploying.");
} else {
  const { ListObjectsCommand, S3Client } = require("@aws-sdk/client-s3");
  const init = config.s3.init || {};
  const client = new S3Client({
    endpoint: init.endpoint,
    forcePathStyle: init.s3ForcePathStyle,
    region: process.env.AWS_REGION || "us-east-1",
  });
  client.send(new ListObjectsCommand({
    Bucket: config.s3.bucketName || process.env.S3_BUCKET_NAME,
    MaxKeys: 1,
  })).then(() => {
    console.log("S3 credentials and endpoint verified");
  }).catch(err => {
    console.error(`S3 preflight failed: ${err.message}`);
    process.exit(1);
  });
}
'

if [[ $ORIGINAL_RUNNING -eq 1 ]]; then
  log "Stopping $CONTAINER for a consistent database backup"
  docker stop "$CONTAINER" >/dev/null
fi

log 'Backing up the database'
docker run --rm \
  --entrypoint node \
  -v "$DATA_DIR:/data" \
  -e "BACKUP_FILE=/data/$(basename "$BACKUP_FILE")" \
  "$IMAGE" -e '
const fs = require("fs");
fs.copyFileSync("/data/nucleus.sqlite", process.env.BACKUP_FILE, fs.constants.COPYFILE_EXCL);
'
[[ -s "$BACKUP_FILE" ]]
cmp -s "$DB_FILE" "$BACKUP_FILE"
printf 'Verified backup: %s\n' "$BACKUP_FILE"

if [[ $ORIGINAL_EXISTS -eq 1 ]]; then
  docker rename "$CONTAINER" "$OLD_CONTAINER"
  RENAMED=1
fi

log "Starting the new $CONTAINER container"
docker run -d \
  --name "$CONTAINER" \
  -p "$HOST_PORT:8080" \
  --network "$NETWORK" \
  "${ENV_ARGS[@]}" \
  -v "$DATA_DIR:/data" \
  -v "$CONFIG_FILE:/data/config.js:ro" \
  "$IMAGE" \
  /data/config.js >/dev/null

READY=0
for _ in {1..30}; do
  if docker exec "$CONTAINER" node -e 'fetch("http://127.0.0.1:8080/").then((response) => { if (!response.ok) throw new Error(String(response.status)); }).catch(() => process.exit(1));' >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 2
done
if [[ $READY -ne 1 ]]; then
  docker logs --tail 100 "$CONTAINER" >&2 || true
  echo 'The new container did not become ready.' >&2
  exit 1
fi

log 'Verifying applications after deployment'
AFTER_COUNT="$(app_count)"
printf 'Applications after: %s\n' "$AFTER_COUNT"
if [[ "$BEFORE_COUNT" != "$AFTER_COUNT" ]]; then
  echo 'Application count changed; keeping the database and backup for inspection.' >&2
  exit 1
fi

if [[ $RENAMED -eq 1 ]]; then
  docker rm "$OLD_CONTAINER" >/dev/null
fi

SUCCESS=1
trap - EXIT
log 'Deployment completed; the existing database and backup are retained'
printf 'Image: %s\nContainer: %s\nBackup: %s\n' "$IMAGE" "$CONTAINER" "$BACKUP_FILE"
