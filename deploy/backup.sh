#!/usr/bin/env bash
# Backup diário do Postgres para o S3. A retenção de 14 dias é feita pela
# regra de ciclo de vida do bucket (prefixo pg/).
set -euo pipefail
cd "$(dirname "$0")"
BUCKET="${BACKUP_BUCKET:-board-kanban-backups-084375561381}"
REGION="${AWS_REGION:-us-east-1}"
key="pg/kanban-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U kanban -d kanban -Fc |
  aws s3 cp --region "$REGION" --only-show-errors - "s3://${BUCKET}/${key}"
echo "Backup enviado: s3://${BUCKET}/${key}"
