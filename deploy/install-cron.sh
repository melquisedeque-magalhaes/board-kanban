#!/usr/bin/env bash
# Agenda o backup diário. A instância é desligada às 19h (StopApiBackend),
# então o backup roda às 18h30 de Brasília, com a máquina ligada.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cat > /etc/cron.d/board-kanban-backup <<CRON
CRON_TZ=America/Sao_Paulo
30 18 * * * root ${DIR}/backup.sh >> /var/log/board-kanban-backup.log 2>&1
CRON
chmod 644 /etc/cron.d/board-kanban-backup
