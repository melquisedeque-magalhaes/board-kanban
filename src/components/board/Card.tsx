"use client";
import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageCircle, MoreHorizontal, Link2, Archive, Ban, TriangleAlert, Wrench, CornerLeftUp, CircleCheck, Bot, Flag } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem,
} from "@/components/ui/context-menu";
import { PRIORITY, PRIORITY_FLAG, CARD_TYPE, CARD_ENVIRONMENT, CARD_RESOURCE, CARD_PLATFORM, SEVERITY, SEVERITY_SWATCH, BLOCKER, BOT, avatarColor, initials, type CardResource, type CardPlatform, type CardStage, type Severity } from "./colors";
import { WorkflowTags, type WorkflowActivity } from "@/components/workflows/workflow-ui";

export function cardLink(id: string) {
  return `${typeof window !== "undefined" ? window.location.origin : ""}/?card=${id}`;
}

export interface CardData {
  id: string; code?: string | null; title: string;
  position: number;
  createdAt: string;
  priority?: "CRITICA" | "ALTA" | "MEDIA" | "BAIXA" | null;
  type?: "BUG" | "FEATURE" | "TAREFA" | "SUBTASK" | null;
  environment?: "PROD" | "HML" | null;
  resource?: CardResource | null;
  platform?: CardPlatform | null;
  foundStage?: CardStage | null;
  severity?: Severity | null;
  blocker?: "IMPEDIMENTO" | "AVISO" | "AJUSTES" | null;
  bot?: boolean;
  aiActivities?: WorkflowActivity[];
  parent?: { id: string; code: string | null; title: string } | null;
  children?: { id: string; column: { name: string } }[];
  version?: string | null;
  assignees: { id: string; name: string; avatarUrl?: string | null }[];
  testedBy?: { id: string; name: string; avatarUrl?: string | null } | null;
  labels: { id: string; name: string; color: string }[];
  _count: { comments: number };
}

// Visual puro do card — reusado pela versão sortable e pelo DragOverlay.
export function CardView({
  card,
  dragging,
}: {
  card: CardData;
  dragging?: boolean;
}) {
  const pr = card.priority ? PRIORITY[card.priority] : null;
  const ty = card.type ? CARD_TYPE[card.type] : null;
  // Contexto numa linha só, sem chip. A etapa fica no drawer e no filtro.
  const context = [
    card.environment && CARD_ENVIRONMENT[card.environment].label,
    card.resource && CARD_RESOURCE[card.resource],
    card.platform && CARD_PLATFORM[card.platform],
  ].filter(Boolean).join(" · ");
  const bl = card.blocker ? BLOCKER[card.blocker] : null;
  const kids = card.children ?? [];
  const operating = card.bot || card.aiActivities?.some((activity) => activity.status === "RUNNING");
  const kidsDone = kids.filter((k) => /(done|conclu)/i.test(k.column.name)).length;
  // Robô usa outline tracejado em vez de borda: a borda já é do bloqueio, e um
  // card pode estar em operação E impedido — as duas marcas convivem.
  const frame: React.CSSProperties = {
    ...(bl ? { borderColor: bl.border, borderLeftColor: bl.border } : null),
    ...(operating ? { outline: `2px dashed ${BOT.border}`, outlineOffset: "2px" } : null),
  };
  return (
    <div
      className={
        "flex flex-col gap-2.5 rounded-lg bg-card p-3 text-card-foreground hover:border-foreground/20 " +
        (bl ? "border-l-4 " : "border ") +
        (dragging ? "shadow-lg" : "shadow-sm")
      }
      style={frame}
    >
      {card.parent ? (
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <CornerLeftUp className="size-3 shrink-0" />
          <span className="truncate">
            {card.parent.code ? `${card.parent.code} · ` : ""}{card.parent.title}
          </span>
        </div>
      ) : null}
      <div className="text-sm leading-snug">
        {card.code ? <span className="font-medium text-muted-foreground">{card.code} · </span> : null}
        {card.title}
      </div>

      {context ? (
        <div className="truncate text-xs text-muted-foreground" title={context}>{context}</div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {card.assignees.length > 0 && (
          <div className="flex items-center gap-1">
            {card.assignees.map((a) => (
              <Avatar key={a.id} className="size-[18px]" title={a.name}>
                {a.avatarUrl ? <AvatarImage src={a.avatarUrl} alt={a.name} /> : null}
                <AvatarFallback
                  className="text-[9px] font-bold text-white"
                  style={{ background: avatarColor(a.name) }}
                >
                  {initials(a.name)}
                </AvatarFallback>
              </Avatar>
            ))}
          </div>
        )}
        {card.testedBy && (
          <span
            className="flex items-center gap-1 rounded-full bg-muted py-0.5 pl-0.5 pr-1.5 text-[10px] font-medium text-muted-foreground"
            title={`Tester / QA: ${card.testedBy.name}`}
          >
            <Avatar className="size-[16px]">
              {card.testedBy.avatarUrl ? <AvatarImage src={card.testedBy.avatarUrl} alt={card.testedBy.name} /> : null}
              <AvatarFallback
                className="text-[8px] font-bold text-white"
                style={{ background: avatarColor(card.testedBy.name) }}
              >
                {initials(card.testedBy.name)}
              </AvatarFallback>
            </Avatar>
            QA
          </span>
        )}
        {ty ? (
          <Badge
            variant="secondary"
            className="border-transparent font-medium"
            style={{ background: ty.bg, color: ty.text }}
          >
            {ty.label}
          </Badge>
        ) : null}
        {card.severity ? (
          <Badge
            variant="secondary"
            className="border-transparent font-medium"
            style={{ background: SEVERITY_SWATCH[card.severity].bg, color: SEVERITY_SWATCH[card.severity].text }}
            title="Severidade (gravidade do defeito)"
          >
            Sev. {SEVERITY[card.severity]}
          </Badge>
        ) : null}
        {pr ? (
          <span className="flex items-center gap-1 text-xs font-medium" title={`Prioridade: ${pr.label}`}>
            <Flag className="size-3" style={{ color: PRIORITY_FLAG[card.priority!] }} fill="currentColor" />
            {pr.label}
          </span>
        ) : null}
        {card.version ? (
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            v{card.version}
          </span>
        ) : null}
        {operating ? (
          <Badge
            variant="secondary"
            className="gap-1 border-transparent font-medium"
            style={{ background: BOT.bg, color: BOT.text }}
            title="Card em operação por um robô"
          >
            <Bot className="size-3" />
            {BOT.label}
          </Badge>
        ) : null}
        {bl ? (
          <Badge
            variant="secondary"
            className="gap-1 border-transparent font-medium"
            style={{ background: bl.bg, color: bl.text }}
          >
            {card.blocker === "IMPEDIMENTO" ? <Ban className="size-3" /> : card.blocker === "AJUSTES" ? <Wrench className="size-3" /> : <TriangleAlert className="size-3" />}
            {bl.label}
          </Badge>
        ) : null}
        {kids.length > 0 ? (
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <CircleCheck className="size-3" /> {kidsDone}/{kids.length}
          </span>
        ) : null}
        {card._count.comments > 0 ? (
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <MessageCircle className="size-3" /> {card._count.comments}
          </span>
        ) : null}
      </div>
      {!!card.aiActivities?.length && <WorkflowTags activities={card.aiActivities} />}
    </div>
  );
}

export function Card({
  card,
  onOpen,
  onArchive,
  dragDisabled,
}: {
  card: CardData;
  onOpen?: (id: string) => void;
  onArchive?: (id: string) => void;
  dragDisabled?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, disabled: dragDisabled });
  const [menuOpen, setMenuOpen] = useState(false);
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  // Enquanto arrasta: o card "real" sobe pro DragOverlay (segue o cursor);
  // aqui fica só a sombra/placeholder tracejado mostrando onde vai cair.
  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        className="h-20 rounded-lg border-2 border-dashed border-foreground/20 bg-muted/40"
      />
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(cardLink(card.id));
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          {...attributes}
          {...listeners}
          onClick={() => onOpen?.(card.id)}
          className="group/card relative cursor-grab active:cursor-grabbing"
        >
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Ações do card"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute right-1.5 top-1.5 z-10 hidden rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground group-hover/card:block data-[state=open]:block"
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={copyLink}>
                <Link2 className="size-4" /> Copiar link
              </DropdownMenuItem>
              {onArchive && (
                <DropdownMenuItem onSelect={() => onArchive(card.id)}>
                  <Archive className="size-4" /> Arquivar card
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <CardView card={card} />
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={copyLink}>
          <Link2 className="size-4" /> Copiar link
        </ContextMenuItem>
        {onArchive && (
          <ContextMenuItem onSelect={() => onArchive(card.id)}>
            <Archive className="size-4" /> Arquivar card
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
