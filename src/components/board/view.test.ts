import { describe, it, expect } from "vitest";
import { applyView, isFiltering, canReorder, activeFilterCount, enteredCardIds, visibleCards, EMPTY_VIEW } from "./view";
import type { ColumnData } from "./Column";

const card = (over: Partial<ColumnData["cards"][number]>) => ({
  id: "x", title: "t", position: 1, priority: null,
  assignees: [], labels: [], _count: { comments: 0 }, ...over,
}) as ColumnData["cards"][number];

const cols: ColumnData[] = [{
  id: "c1", name: "A Fazer", position: 1000, cards: [
    card({ id: "1", title: "Implementar Tool Search", code: "TI-1", priority: "ALTA", assignees: [{ id: "u1", name: "MS" }] }),
    card({ id: "2", title: "Bug no login", priority: "BAIXA" }),
    card({ id: "3", title: "Ajuste CSS", priority: "MEDIA" }),
  ],
}];

describe("applyView", () => {
  it("busca por título e código", () => {
    expect(applyView(cols, { ...EMPTY_VIEW, query: "tool" })[0].cards.map((c) => c.id)).toEqual(["1"]);
    expect(applyView(cols, { ...EMPTY_VIEW, query: "ti-1" })[0].cards.map((c) => c.id)).toEqual(["1"]);
  });
  it("filtro por pessoa também casa o tester", () => {
    const qaCols: ColumnData[] = [{ id: "c", name: "Teste", position: 1, cards: [
      card({ id: "t", title: "Testado", testedBy: { id: "qa1", name: "QA" } }),
      card({ id: "o", title: "Outro" }),
    ] }];
    expect(applyView(qaCols, { ...EMPTY_VIEW, assignee: "qa1" })[0].cards.map((c) => c.id)).toEqual(["t"]);
  });

  it("filtra por prioridade e assignee", () => {
    expect(applyView(cols, { ...EMPTY_VIEW, priority: "ALTA" })[0].cards.map((c) => c.id)).toEqual(["1"]);
    expect(applyView(cols, { ...EMPTY_VIEW, assignee: "u1" })[0].cards.map((c) => c.id)).toEqual(["1"]);
  });
  it("filtra por ambiente, recurso, plataforma, etapa e severidade e conta como filtro ativo", () => {
    const c: ColumnData[] = [{ id: "c", name: "A Fazer", position: 1, cards: [
      card({ id: "p", environment: "PROD" }), card({ id: "h", environment: "HML" }), card({ id: "n" }),
    ] }];
    const r: ColumnData[] = [{ id: "c", name: "A Fazer", position: 1, cards: [
      card({ id: "a", resource: "CHAT", platform: "WEB" }), card({ id: "b", resource: "CHAT", platform: "API" }),
    ] }];
    const both = { ...EMPTY_VIEW, resource: "CHAT" as const, platform: "API" as const };
    expect(applyView(r, both)[0].cards.map((x) => x.id)).toEqual(["b"]);
    expect(activeFilterCount(both)).toBe(2);
    expect(isFiltering(both)).toBe(true);
    const f: ColumnData[] = [{ id: "c", name: "A Fazer", position: 1, cards: [
      card({ id: "a", foundStage: "CAMPANHA", severity: "ALTA" }),
      card({ id: "b", foundStage: "CAMPANHA", severity: "BAIXA", priority: "ALTA" }),
    ] }];
    const sev = { ...EMPTY_VIEW, foundStage: "CAMPANHA" as const, severity: "ALTA" as const };
    expect(applyView(f, sev)[0].cards.map((x) => x.id)).toEqual(["a"]);
    expect(activeFilterCount(sev)).toBe(2);
    expect(isFiltering(sev)).toBe(true);
    const v = { ...EMPTY_VIEW, environment: "PROD" as const };
    expect(applyView(c, v)[0].cards.map((x) => x.id)).toEqual(["p"]);
    expect(applyView(c, EMPTY_VIEW)[0].cards).toHaveLength(3);
    expect(isFiltering(v)).toBe(true);
    expect(activeFilterCount(v)).toBe(1);
  });
  it("ordena por prioridade (CRÍTICA→BAIXA) e por título", () => {
    expect(applyView(cols, { ...EMPTY_VIEW, sort: "priority" })[0].cards.map((c) => c.id)).toEqual(["1", "3", "2"]);
    expect(applyView(cols, { ...EMPTY_VIEW, sort: "title" })[0].cards.map((c) => c.title)).toEqual(["Ajuste CSS", "Bug no login", "Implementar Tool Search"]);
  });
  it("isFiltering reflete qualquer controle ativo (mas não o default agrupado)", () => {
    expect(isFiltering(EMPTY_VIEW)).toBe(false);
    expect(isFiltering({ ...EMPTY_VIEW, query: "x" })).toBe(true);
    expect(isFiltering({ ...EMPTY_VIEW, sort: "title" })).toBe(true);
    expect(isFiltering({ ...EMPTY_VIEW, sort: "priority" })).toBe(true);
  });

  it("canReorder libera drag com filtros/busca ativos e só trava sort que ignora position", () => {
    // default (manual) → pode arrastar
    expect(canReorder(EMPTY_VIEW)).toBe(true);
    // filtros de faceta e busca NÃO travam o drag (era o bug)
    expect(canReorder({ ...EMPTY_VIEW, query: "x" })).toBe(true);
    expect(canReorder({ ...EMPTY_VIEW, priority: "ALTA" })).toBe(true);
    expect(canReorder({ ...EMPTY_VIEW, type: "BUG" })).toBe(true);
    expect(canReorder({ ...EMPTY_VIEW, assignee: "u1" })).toBe(true);
    // sort por prioridade respeita position (desempate) → drag continua válido
    expect(canReorder({ ...EMPTY_VIEW, sort: "priority" })).toBe(true);
    // title/created ignoram position → reorder não gruda, drag travado
    expect(canReorder({ ...EMPTY_VIEW, sort: "title" })).toBe(false);
    expect(canReorder({ ...EMPTY_VIEW, sort: "created" })).toBe(false);
  });
});

describe("agrupamento fixo por prioridade (default global)", () => {
  it("o modo manual (default) sempre agrupa por prioridade, com position como desempate", () => {
    const c: ColumnData[] = [{
      id: "c1", name: "A Fazer", position: 1000, cards: [
        card({ id: "a", priority: "BAIXA", position: 1 }),
        card({ id: "b", priority: "CRITICA", position: 5 }),
        card({ id: "c", priority: "ALTA", position: 2 }),
        card({ id: "d", priority: "ALTA", position: 1 }),
        card({ id: "e", priority: null, position: 1 }),
        card({ id: "f", priority: "MEDIA", position: 1 }),
      ],
    }];
    // CRÍTICA → ALTA (por position) → MÉDIA → BAIXA → sem prioridade
    expect(applyView(c, EMPTY_VIEW)[0].cards.map((x) => x.id)).toEqual(["b", "d", "c", "f", "a", "e"]);
  });

  it("CRÍTICA fica acima de ALTA no sort explícito", () => {
    const c: ColumnData[] = [{
      id: "c1", name: "A Fazer", position: 1000, cards: [
        card({ id: "alta", priority: "ALTA" }),
        card({ id: "crit", priority: "CRITICA" }),
      ],
    }];
    expect(applyView(c, { ...EMPTY_VIEW, sort: "priority" })[0].cards.map((x) => x.id)).toEqual(["crit", "alta"]);
  });
});

describe("card que entra numa coluna longa", () => {
  const col = (id: string, ids: string[]): ColumnData => ({ id, name: id, position: 1, cards: ids.map((i) => card({ id: i })) });

  it("enteredCardIds acha movidos e criados, e ignora reordenação e saída", () => {
    const prev = [col("a", ["1", "2", "3"]), col("b", ["4"])];
    expect(enteredCardIds(prev, [col("a", ["3", "2"]), col("b", ["4", "1", "novo"])])).toEqual(["1", "novo"]);
    expect(enteredCardIds(prev, [col("a", ["3", "1"]), col("b", ["4"])])).toEqual([]);
  });

  it("visibleCards mantém o card que entrou, na ordem, além do limite", () => {
    const cards = ["1", "2", "3", "4", "5"].map((id) => ({ id }));
    expect(visibleCards(cards, 2).map((c) => c.id)).toEqual(["1", "2"]);
    expect(visibleCards(cards, 2, new Set(["1", "4"])).map((c) => c.id)).toEqual(["1", "2", "4"]);
  });
});

describe("filtro de plataforma Desktop", () => {
  const c: ColumnData[] = [{ id: "c", name: "A Fazer", position: 1, cards: [
    card({ id: "ambos", platform: "DESKTOP" }), card({ id: "win", platform: "DESKTOP_WINDOWS" }),
    card({ id: "mac", platform: "DESKTOP_MACOS" }), card({ id: "web", platform: "WEB" }), card({ id: "vazio" }),
  ] }];
  it.each([
    ["DESKTOP_WINDOWS", ["ambos", "win"]], ["DESKTOP_MACOS", ["ambos", "mac"]],
    ["DESKTOP", ["ambos"]], ["WEB", ["web"]],
  ] as const)("%s mostra %j", (platform, ids) => {
    expect(applyView(c, { ...EMPTY_VIEW, platform })[0].cards.map((x) => x.id)).toEqual(ids);
  });
});
