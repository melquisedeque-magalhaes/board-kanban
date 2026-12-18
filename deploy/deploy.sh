#!/usr/bin/env bash
# Atualiza o board na EC2 para um commit da main e sobe os containers.
# Uso: deploy.sh <sha>   (chamado pelo GitHub Actions via SSM)
set -euo pipefail
REPO_DIR=/opt/board-kanban/app
REPO_URL=https://github.com/melquisedeque-magalhaes/board-kanban.git
SHA="${1:?informe o SHA}"

if [ ! -d "$REPO_DIR/.git" ]; then
  git clone --quiet "$REPO_URL" "$REPO_DIR"
fi
cd "$REPO_DIR"
git fetch --quiet origin main
git checkout --quiet --force "$SHA"

cd deploy
./render-env.sh
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml up -d --remove-orphans
./install-cron.sh

# Espera o app ficar saudável (migração roda na subida).
for _ in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose -f docker-compose.prod.yml ps -q app)")"
  [ "$status" = "healthy" ] && break
  sleep 5
done
[ "$status" = "healthy" ] || { docker compose -f docker-compose.prod.yml logs --tail 80 app; exit 1; }

docker image prune -f >/dev/null
# Cache de build cresce a cada deploy; disco é de 30 GB.
docker builder prune -f --filter until=168h >/dev/null
echo "Deploy de ${SHA} concluído."
