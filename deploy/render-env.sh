#!/usr/bin/env bash
# Gera deploy/.env a partir do SSM Parameter Store (/board-kanban/prod/*).
# Os valores nunca são impressos; o arquivo fica só legível pelo root.
# NEON_* ficam de fora: só servem para o ensaio e o corte da migração.
set -euo pipefail
cd "$(dirname "$0")"
REGION="${AWS_REGION:-us-east-1}"
umask 077
tmp="$(mktemp)"
aws ssm get-parameters-by-path --region "$REGION" --path /board-kanban/prod/ --with-decryption --output json |
  python3 -c '
import json, sys
for p in json.load(sys.stdin)["Parameters"]:
    name = p["Name"].rsplit("/", 1)[1]
    value = p["Value"]
    if name.startswith("NEON_"):
        continue
    if "\n" not in value and "\x27" not in value:
        # Aspas simples: valor literal, sem interpolação do Compose.
        print(f"{name}=\x27{value}\x27")
    elif "$" not in value:
        escaped = value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n")
        print(f"{name}=\"{escaped}\"")
    else:
        sys.exit(f"Valor de {name} não pode ser escrito com segurança no .env")
' > "$tmp"
for required in POSTGRES_PASSWORD APP_DOMAIN NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY CLERK_SECRET_KEY; do
  grep -q "^${required}=" "$tmp" || { echo "Parâmetro ausente no SSM: ${required}" >&2; rm -f "$tmp"; exit 1; }
done
mv "$tmp" .env
