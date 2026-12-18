#!/usr/bin/env bash
# Gera deploy/.env a partir do SSM Parameter Store (/board-kanban/prod/*).
# Os valores nunca são impressos; o arquivo fica só legível pelo root.
set -euo pipefail
cd "$(dirname "$0")"
REGION="${AWS_REGION:-us-east-1}"
umask 077
tmp="$(mktemp)"
aws ssm get-parameters-by-path --region "$REGION" --path /board-kanban/prod/ --with-decryption \
  --query 'Parameters[].[Name,Value]' --output text |
  while IFS=$'\t' read -r name value; do
    printf '%s=%s\n' "${name##*/}" "$value"
  done > "$tmp"
for required in POSTGRES_PASSWORD APP_DOMAIN NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY; do
  grep -q "^${required}=" "$tmp" || { echo "Parâmetro ausente no SSM: ${required}" >&2; rm -f "$tmp"; exit 1; }
done
mv "$tmp" .env
