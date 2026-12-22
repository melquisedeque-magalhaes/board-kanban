import { platformsMatching } from "@/lib/platform";
import type { ColumnData } from "./Column";
import type { CardResource, CardPlatform, CardStage, Severity } from "./colors";

export type SortMode = "manual" | "priority" | "title" | "created";
export type SortDir = "asc" | "desc";

export interface ViewState {
  query: string;
  priority: "CRITICA" | "ALTA" | "MEDIA" | "BAIXA" | null;
  type: "BUG" | "FEATURE" | "TAREFA" | null;
  environment: "PROD" | "HML" | null;
  resource: CardResource | null;
  platform: CardPlatform | null;
  foundStage: CardStage | null;
  severity: Severity | null;
  assignee: string | null; // user id
  sort: SortMode;
  sortDir: SortDir;
}

export const EMPTY_VIEW: ViewState = { query: "", priority: null, type: null, environment: null, resource: null, platform: null, foundStage: null, severity: null, assignee: null, sort: "manual", sortDir: "asc" };

const PRIORITY_RANK: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };
export const priorityRank = (p?: string | null) => PRIORITY_RANK[p ?? ""] ?? 9;

// Filtra (busca + prioridade + assignee) e ordena os cards de cada coluna.
// Default global: os cards ficam sempre AGRUPADOS por prioridade (Urgente→Próxima→
// Normal→Pode esperar→sem), com `position` como desempate — assim o drag reordena dentro
// da mesma faixa. O sort "title" é a única ordenação que ignora a prioridade.
export function applyView(columns: ColumnData[], v: ViewState): ColumnData[] {
  const q = v.query.trim().toLowerCase();
  return columns.map((col) => {
    const cards = col.cards.filter((c) => {
      if (q && !`${c.code ?? ""} ${c.title}`.toLowerCase().includes(q)) return false;
      if (v.priority && c.priority !== v.priority) return false;
      if (v.type && c.type !== v.type) return false;
      if (v.environment && c.environment !== v.environment) return false;
      if (v.resource && c.resource !== v.resource) return false;
      if (v.platform && !(c.platform && platformsMatching(v.platform).includes(c.platform))) return false;
      if (v.foundStage && c.foundStage !== v.foundStage) return false;
      if (v.severity && c.severity !== v.severity) return false;
      // Filtro por pessoa casa responsável ou tester: quem testou não some do board
      // quando o card sai de Teste e os responsáveis mudam.
      if (v.assignee && !c.assignees.some((a) => a.id === v.assignee) && c.testedBy?.id !== v.assignee) return false;
      return true;
    });
    const sorted = [...cards];
    const dir = v.sortDir === "desc" ? -1 : 1;
    if (v.sort === "title") {
      sorted.sort((a, b) => dir * a.title.localeCompare(b.title, "pt-BR"));
    } else if (v.sort === "created") {
      // asc = mais antigos primeiro; desc = mais recentes primeiro.
      sorted.sort((a, b) => dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
    } else if (v.sort === "priority") {
      // asc = Urgente→Pode esperar; desc = o inverso. Desempata por position.
      sorted.sort((a, b) => dir * (priorityRank(a.priority) - priorityRank(b.priority)) || a.position - b.position);
    } else {
      // "manual" (default): agrupa por prioridade, desempata por position.
      sorted.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || a.position - b.position);
    }
    return { ...col, cards: sorted };
  });
}

// Cards que entraram numa coluna entre duas versões do board (movidos ou criados).
export function enteredCardIds(prev: ColumnData[], next: ColumnData[]): string[] {
  const before = new Map(prev.flatMap((col) => col.cards.map((c) => [c.id, col.id] as const)));
  return next.flatMap((col) => col.cards.filter((c) => before.get(c.id) !== col.id).map((c) => c.id));
}

// Primeiros `limit` cards da coluna, mais os que acabaram de entrar nela: sem isso,
// card movido para uma coluna longa sumiria atrás do "Mostrar mais".
export function visibleCards<T extends { id: string }>(cards: T[], limit: number, entered?: ReadonlySet<string>): T[] {
  return cards.filter((c, i) => i < limit || !!entered?.has(c.id));
}

// Indica se há qualquer controle de view ativo (busca, faceta ou ordenação).
// Usado para hints de UI — NÃO para travar o drag (ver canReorder).
export function isFiltering(v: ViewState): boolean {
  return !!(v.query.trim() || v.priority || v.type || v.environment || v.resource || v.platform || v.foundStage || v.severity || v.assignee || v.sort !== "manual");
}

// O drag reordena/move dentro de `display` (a view já filtrada) e persiste a
// nova `position`. Filtros de faceta e busca NÃO invalidam isso — mover cards
// entre colunas e reordenar dentro da faixa de prioridade continua valendo.
// Só travamos quando a ordenação IGNORA `position` (title/created): aí um
// reorder manual não gruda (o applyView re-ordena) e o drag confundiria.
export function canReorder(v: ViewState): boolean {
  return v.sort === "manual" || v.sort === "priority";
}

export function activeFilterCount(v: ViewState): number {
  return (v.priority ? 1 : 0) + (v.type ? 1 : 0) + (v.environment ? 1 : 0) + (v.resource ? 1 : 0) + (v.platform ? 1 : 0) +
    (v.foundStage ? 1 : 0) + (v.severity ? 1 : 0) + (v.assignee ? 1 : 0);
}
