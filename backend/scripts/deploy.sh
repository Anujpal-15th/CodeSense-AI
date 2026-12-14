#!/usr/bin/env bash
# Runs ON the server (GitHub Actions calls it over SSH after `git reset` to the
# pushed commit). Builds, restarts, and checks that code really runs in the
# sandbox. If anything fails, the previous jar and sandbox image come back.
set -euo pipefail

cd "$(dirname "$0")/.."   # backend/
JAR=target/codesense-ai-backend-0.0.1-SNAPSHOT.jar
PREV_JAR="$HOME/codesense-prev.jar"
IMAGE=codesense/execution-sandbox

[ -f "$JAR" ] && cp "$JAR" "$PREV_JAR"
sudo docker image inspect "$IMAGE:latest" >/dev/null 2>&1 && sudo docker tag "$IMAGE:latest" "$IMAGE:prev"

rollback() {
  echo "DEPLOY FAILED - rolling back to the previous build" >&2
  if [ -f "$PREV_JAR" ]; then
    mkdir -p target && cp "$PREV_JAR" "$JAR"
  fi
  sudo docker image inspect "$IMAGE:prev" >/dev/null 2>&1 && sudo docker tag "$IMAGE:prev" "$IMAGE:latest"
  sudo systemctl restart codesense
  exit 1
}
trap rollback ERR

mvn clean package -DskipTests -q
sudo docker build -q -t "$IMAGE:latest" docker/execution-sandbox
sudo systemctl restart codesense

# Health check: the app is up AND a real run works end to end in the sandbox.
for _ in $(seq 1 40); do
  curl -sf -o /dev/null http://127.0.0.1:8080/api/identity && break
  sleep 3
done
curl -sf -o /dev/null http://127.0.0.1:8080/api/identity
curl -sf -m 60 -H 'Content-Type: application/json' \
  -d '{"sourceCode":"print(40 + 2)","language":"python"}' \
  http://127.0.0.1:8080/api/executions | grep -q '"consoleOutput":"42\\n"'

trap - ERR
echo "DEPLOY OK"
