-- CreateEnum
CREATE TYPE "CardOrigin" AS ENUM ('PROD', 'HML');

-- CreateEnum
CREATE TYPE "CardResource" AS ENUM ('CHAT', 'WORKFLOW_RUNS', 'BASE_CONHECIMENTO', 'MCP', 'DESKTOP', 'ADMIN', 'INFRA');

-- CreateEnum
CREATE TYPE "CardPlatform" AS ENUM ('WEB', 'DESKTOP_WINDOWS', 'DESKTOP_MACOS', 'API');

-- CreateEnum
CREATE TYPE "CardPhase" AS ENUM ('DEV', 'TESTE_QA', 'CAMPANHA', 'NIGHTLY_E2E', 'PRODUCAO');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('CRITICA', 'ALTA', 'MEDIA', 'BAIXA');

-- AlterTable
ALTER TABLE "Card" ADD COLUMN "origin" "CardOrigin",
ADD COLUMN "resource" "CardResource",
ADD COLUMN "platform" "CardPlatform",
ADD COLUMN "foundPhase" "CardPhase",
ADD COLUMN "severity" "Severity";

-- CreateIndex
CREATE INDEX "Card_columnId_archivedAt_idx" ON "Card"("columnId", "archivedAt");

-- CreateIndex
CREATE INDEX "Comment_cardId_idx" ON "Comment"("cardId");
