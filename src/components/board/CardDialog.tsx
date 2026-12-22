"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Check } from "lucide-react";
import type { ColumnData } from "./Column";
import type { UserLite } from "./Chrome";
import { PRIORITY, CARD_RESOURCE, CARD_PLATFORM, CARD_STAGE, SEVERITY } from "./colors";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const DRAFT_KEY = "cardDraft";

interface Draft { title?: string; priority?: string; type?: string; environment?: string; resource?: string; platform?: string; foundStage?: string; severity?: string; version?: string; requestedBy?: string }

function readDraft(): Draft {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}"); } catch { return {}; }
}

export function CardDialog({ columns, users, initialColumnId, onClose, onCreated }: {
  columns: ColumnData[];
  users: UserLite[];
  initialColumnId: string;
  onClose: () => void;
  onCreated: (cardId: string) => void;
}) {
  const draft = readDraft();
  const [columnId, setColumnId] = useState(initialColumnId);
  const [title, setTitle] = useState(draft.title ?? "");
  const [priority, setPriority] = useState(draft.priority ?? "");
  const [type, setType] = useState(draft.type ?? "");
  const [environment, setEnvironment] = useState(draft.environment ?? "");
  const [resource, setResource] = useState(draft.resource ?? "");
  const [platform, setPlatform] = useState(draft.platform ?? "");
  const [foundStage, setFoundStage] = useState(draft.foundStage ?? "");
  const [severity, setSeverity] = useState(draft.severity ?? "");
  const [version, setVersion] = useState(draft.version ?? "");
  const [requestedBy, setRequestedBy] = useState(draft.requestedBy ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Prévia da próxima chave, só pra exibir. Read-only: abrir/fechar o dialog não
  // consome nada. O número real é gerado no create (server). Pode divergir por 1
  // se outro card for criado no meio — aceito (ver spec TI-129).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch("/api/cards/next-code");
        if (alive && r.ok) setPreviewCode((await r.json()).code);
      } catch { /* offline — cria sem prévia, backend gera no create */ }
    })();
    return () => { alive = false; };
  }, []);

  async function copyCode() {
    if (!previewCode) return;
    try {
      await navigator.clipboard.writeText(previewCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard bloqueado */ }
  }

  // Persiste o rascunho enquanto edita (não some ao fechar sem salvar).
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, priority, type, environment, resource, platform, foundStage, severity, version, requestedBy }));
    } catch { /* storage bloqueado */ }
  }, [title, priority, type, environment, resource, platform, foundStage, severity, version, requestedBy]);

  const hasContent = !!(title.trim() || priority || type || environment || resource || platform || foundStage || severity || version.trim() || requestedBy);

  function clearDraft() {
    setTitle(""); setPriority(""); setType(""); setEnvironment(""); setResource(""); setPlatform(""); setFoundStage(""); setSeverity(""); setVersion(""); setRequestedBy("");
    setColumnId(initialColumnId);
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage bloqueado */ }
    setConfirmClear(false);
  }

  async function save() {
    if (!title.trim() || saving) return;
    setSaving(true);
    const res = await fetch("/api/cards", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        columnId, title,
        priority: priority || undefined,
        type: type || undefined,
        environment: (type === "BUG" && environment) || undefined,
        resource: resource || undefined,
        platform: platform || undefined,
        foundStage: (type === "BUG" && foundStage) || undefined,
        severity: (type === "BUG" && severity) || undefined,
        version: version.trim() || undefined,
        requestedBy: requestedBy || undefined,
      }),
    });
    setSaving(false);
    if (!res.ok) { toast.error("Falha ao criar card"); return; }
    const created = await res.json();
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage bloqueado */ }
    onCreated(created.id); onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo card</DialogTitle>
        </DialogHeader>

        <FieldGroup>
          {previewCode && (
            <Field>
              <FieldLabel>Chave (prévia)</FieldLabel>
              <div className="flex items-center gap-2">
                <Input value={previewCode} readOnly className="font-mono" />
                <Button
                  type="button" variant="outline" size="icon"
                  onClick={copyCode} aria-label="Copiar chave"
                >
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor="card-title">Título</FieldLabel>
            <Input
              id="card-title" autoFocus placeholder="Ex.: Corrigir bug do login"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") save(); }}
            />
          </Field>

          <Field>
            <FieldLabel>Coluna</FieldLabel>
            <Select value={columnId} onValueChange={setColumnId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {columns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Prioridade</FieldLabel>
            <Select value={priority || "none"} onValueChange={(v) => setPriority(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Sem prioridade</SelectItem>
                  {Object.entries(PRIORITY).map(([v, { label }]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Tipo</FieldLabel>
            <Select value={type || "none"} onValueChange={(v) => setType(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Sem tipo</SelectItem>
                  <SelectItem value="BUG">Bug</SelectItem>
                  <SelectItem value="FEATURE">Feature</SelectItem>
                  <SelectItem value="TAREFA">Tarefa</SelectItem>
                  <SelectItem value="SUBTASK">Subtask</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          {type === "BUG" && (
            <>
              <Field>
                <FieldLabel>Ambiente</FieldLabel>
                <Select value={environment || "none"} onValueChange={(v) => setEnvironment(v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">Sem ambiente</SelectItem>
                      <SelectItem value="PROD">Produção</SelectItem>
                      <SelectItem value="HML">HML</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Etapa em que foi achado</FieldLabel>
                <Select value={foundStage || "none"} onValueChange={(v) => setFoundStage(v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">Sem etapa</SelectItem>
                      {Object.entries(CARD_STAGE).map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Severidade</FieldLabel>
                <Select value={severity || "none"} onValueChange={(v) => setSeverity(v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">Sem severidade</SelectItem>
                      {Object.entries(SEVERITY).map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </>
          )}

          <Field>
            <FieldLabel>Recurso</FieldLabel>
            <Select value={resource || "none"} onValueChange={(v) => setResource(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Sem recurso</SelectItem>
                  {Object.entries(CARD_RESOURCE).map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Plataforma</FieldLabel>
            <Select value={platform || "none"} onValueChange={(v) => setPlatform(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Sem plataforma</SelectItem>
                  {Object.entries(CARD_PLATFORM).map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="card-version">Versão</FieldLabel>
            <Input
              id="card-version" placeholder="Ex.: 2.3.1"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") save(); }}
            />
          </Field>

          <Field>
            <FieldLabel>Solicitado por</FieldLabel>
            <Select value={requestedBy || "none"} onValueChange={(v) => setRequestedBy(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Quem solicitou…" /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Ninguém</SelectItem>
                  {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>

        <DialogFooter className="sm:justify-between">
          <Button
            variant="ghost"
            className="text-muted-foreground hover:text-foreground"
            disabled={!hasContent}
            onClick={() => setConfirmClear(true)}
          >
            Limpar
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Criando…" : "Criar"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>

      <Dialog open={confirmClear} onOpenChange={(o) => { if (!o) setConfirmClear(false); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Limpar informações?</DialogTitle>
            <DialogDescription>
              O rascunho deste card (título, prioridade, tipo, ambiente, recurso, plataforma, etapa, severidade e versão) será apagado. Não pode ser desfeito.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={clearDraft}>Limpar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
