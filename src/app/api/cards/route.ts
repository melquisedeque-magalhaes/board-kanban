import { NextResponse } from "next/server";
import { listCards, createCard } from "@/server/cards";
import { CardInputError } from "@/server/types";
import { requireUser } from "@/server/auth-guard";
import { syncCurrentUser } from "@/server/users";
import type { Priority, CardType, CardEnvironment, CardResource, CardPlatform, CardStage, Severity } from "@prisma/client";

export async function GET(req: Request) {
  const unauth = await requireUser();
  if (unauth) return unauth;
  const sp = new URL(req.url).searchParams;
  const cards = await listCards({
    board: sp.get("board") ?? undefined,
    columnId: sp.get("columnId") ?? undefined,
    assignee: sp.get("assignee") ?? undefined,
    priority: (sp.get("priority") as Priority) ?? undefined,
    type: (sp.get("type") as CardType) ?? undefined,
    environment: (sp.get("environment") as CardEnvironment) ?? undefined,
    resource: (sp.get("resource") as CardResource) ?? undefined,
    platform: (sp.get("platform") as CardPlatform) ?? undefined,
    foundStage: (sp.get("foundStage") as CardStage) ?? undefined,
    severity: (sp.get("severity") as Severity) ?? undefined,
  });
  return NextResponse.json(cards);
}

export async function POST(req: Request) {
  const unauth = await requireUser();
  if (unauth) return unauth;
  const body = await req.json();
  // Quem cria o card vira "Solicitado por" por padrão. Se o request já informar
  // requestedBy (escolha explícita na UI), respeita e não sobrescreve.
  if (!body.requestedBy) {
    const me = await syncCurrentUser();
    if (me) body.requestedBy = me.id;
  }
  try {
    return NextResponse.json(await createCard(body), { status: 201 });
  } catch (error) {
    if (error instanceof CardInputError) return new Response(error.message, { status: 400 });
    throw error;
  }
}
