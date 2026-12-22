import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { DndContext } from "@dnd-kit/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Column, COLUMN_PAGE_SIZE } from "./Column";
import type { CardData } from "./Card";

/**
 * 1. Renderiza a coluna no servidor com N cards.
 * 2. Conta os cards desenhados e confere o botão "Mostrar mais" e os chips.
 * Sem banco nem rede; nada a limpar no fim.
 */
const card = (i: number, over: Partial<CardData> = {}): CardData => ({
  id: `c${i}`, title: `Card ${i}`, position: i, createdAt: "2026-12-22T00:00:00.000Z",
  assignees: [], labels: [], _count: { comments: 0 }, ...over,
});

function render(cards: CardData[]) {
  const html = renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <DndContext>
        <Column column={{ id: "col", name: "Concluído", position: 1, cards }} users={[]} onAdd={() => {}} />
      </DndContext>
    </QueryClientProvider>,
  ).replaceAll("<!-- -->", "");
  return { html, drawn: html.split("group/card relative").length - 1 };
}

describe("Column", () => {
  it("desenha só a primeira página, mas conta a coluna inteira", () => {
    const { html, drawn } = render(Array.from({ length: 542 }, (_, i) => card(i)));
    expect(drawn).toBe(COLUMN_PAGE_SIZE);
    expect(html).toContain(">542<");
    expect(html).toContain("Mostrar mais 30 de 512");
  });

  it("não oferece mais cards quando a página cobre a coluna", () => {
    const { html, drawn } = render(Array.from({ length: COLUMN_PAGE_SIZE }, (_, i) => card(i)));
    expect(drawn).toBe(COLUMN_PAGE_SIZE);
    expect(html).not.toContain("Mostrar mais");
  });

  it("mostra os campos de classificação no card", () => {
    const { html } = render([card(1, { environment: "PROD", resource: "BASE_CONHECIMENTO", platform: "DESKTOP_MACOS", foundStage: "NIGHTLY_E2E", severity: "ALTA", priority: "CRITICA" })]);
    for (const label of ["Produção · Base de conhecimento · Desktop macOS", "Sev. Alta", "Urgente"]) expect(html).toContain(label);
    expect(html).not.toContain("Nightly/e2e"); // etapa só no drawer e no filtro
  });
});
