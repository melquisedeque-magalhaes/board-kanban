# Board Kanban + MCP

Uma aplicação Kanban moderna construída com Next.js 16, TypeScript, Prisma 7 e PostgreSQL. Oferece uma interface drag-and-drop intuitiva para gerenciar colunas e cards, além de um servidor MCP (Model Context Protocol) totalmente funcional para integração com clientes MCP.

## Stack Tecnológico

- **Framework**: Next.js 16 (App Router)
- **Linguagem**: TypeScript
- **Banco de Dados**: PostgreSQL 16 (via Docker)
- **ORM**: Prisma 7 com adaptador PrismaPg
- **Drag & Drop**: dnd-kit
- **MCP Server**: @modelcontextprotocol/sdk
- **UI**: Lucide React (ícones)
- **Validação**: Zod
- **Testes**: Vitest

## Requisitos

- Node.js 18+
- Docker & Docker Compose
- npm 9+

## Instalação Local

### 1. Clonar o repositório

```bash
git clone <repo-url>
cd board-kanban
```

### 2. Instalar dependências

```bash
npm install
```

O script `postinstall` executa automaticamente `prisma generate`.

### 3. Iniciar o banco de dados

```bash
npm run db:up
```

Isso inicia um contêiner PostgreSQL na porta 5432 com credenciais padrão:
- Usuário: `kanban`
- Senha: `kanban`
- Banco: `kanban`

### 4. Configurar variáveis de ambiente

Crie um arquivo `.env` (baseado em `.env.example`):

```bash
cp .env.example .env
```

Edite o `.env` com suas credenciais:

```bash
DATABASE_URL="postgresql://kanban:kanban@localhost:5432/kanban?schema=public"
MCP_TOKEN="seu-token-mcp-aqui"
```

Para gerar um `MCP_TOKEN` seguro (recomendado para produção):

```bash
openssl rand -hex 24
```

### 5. Executar migrações

```bash
npm run db:migrate
```

### 6. Seed do banco (dados iniciais)

```bash
npm run db:seed
```

Popula o banco com um board padrão, colunas, cards de exemplo, usuários e labels.

### 7. Iniciar o servidor de desenvolvimento

```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000) em seu navegador.

## Scripts npm

| Script | Descrição |
|--------|-----------|
| `npm run dev` | Inicia o servidor de desenvolvimento (Next.js) |
| `npm run build` | Cria uma build otimizada para produção |
| `npm start` | Inicia o servidor em modo produção |
| `npm run lint` | Executa ESLint no código |
| `npm test` | Executa a suite de testes (Vitest) |
| `npm run db:up` | Inicia o contêiner PostgreSQL (Docker Compose) |
| `npm run db:migrate` | Executa migrações Prisma pendentes |
| `npm run db:seed` | Popula o banco com dados iniciais |

## Arquitetura

### Camadas

- **UI** (`src/app/`): Página Next.js com React Server Components e Client Components
- **API REST** (`src/app/api/`): Rotas CRUD para colunas, cards e comentários
- **MCP Server** (`src/mcp/`): Servidor MCP com 32 ferramentas
- **Domain** (`src/server/`): Lógica compartilhada consumida por REST e MCP
- **Database** (`src/lib/db.ts`): Cliente Prisma com adaptador PrismaPg
- **Lib** (`src/lib/`): Utilitários (posicionamento, tipos, etc.)

### Fluxo de Dados

```
Cliente (UI/MCP)
  ↓
REST API ou MCP Server
  ↓
Domain Layer (src/server/cards.ts)
  ↓
Prisma ORM
  ↓
PostgreSQL
```

## Variáveis de Ambiente

| Variável | Descrição | Exemplo |
|----------|-----------|---------|
| `DATABASE_URL` | String de conexão PostgreSQL | `postgresql://user:pass@localhost:5432/kanban?schema=public` |
| `MCP_TOKEN` | Token Bearer para autenticação MCP | `abc123def456...` (gerar com `openssl rand -hex 24`) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Chave pública do Clerk | `pk_test_...` (dashboard Clerk) |
| `CLERK_SECRET_KEY` | Chave secreta do Clerk | `sk_test_...` (dashboard Clerk) |

## Autenticação (Clerk)

O board e a REST API ficam **atrás de login** (Clerk). O `/api/mcp` **NÃO** — os agentes autenticam por `Authorization: Bearer $MCP_TOKEN`, não por sessão Clerk (o `src/proxy.ts` marca `/api/mcp` como rota pública).

**Setup:**
1. Criar app no [dashboard do Clerk](https://dashboard.clerk.com) (ou `npx clerk@latest init`, que já cria o app e preenche o `.env`).
2. Habilitar os métodos de login: **Email** (marcar **"Email verification link"** para magic link de verdade, não código) + **Google** (Social Connections).
3. Setar `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` e `CLERK_SECRET_KEY` (local em `.env`, e na Vercel).

**Rotas:** `/sign-in`, `/sign-up` (componentes Clerk). Não-logado é redirecionado pro `/sign-in`. O `<UserButton>` na top bar faz logout/perfil.

**Sync de usuário:** no primeiro acesso logado, `syncCurrentUser()` (`src/server/users.ts`) faz upsert do usuário Clerk na tabela `User` (por `clerkId`) → o logado vira assignee/autor real.

## Modelo de Dados

### Entidades Principais

- **Board**: Agrupamento top-level de colunas
- **Column**: Coluna do kanban com cards, cor (`color`, hex) e ordem (`position`)
- **Card**: Tarefa/item com título, descrição, prioridade, ambiente (`PROD`/`HML`), recurso, plataforma, etapa, severidade, assignees, labels, comentários e a marca `bot` (em operação por um agente)
- **User**: Usuário que pode ser assignee ou autor de comentários
- **Label**: Tag para categorizar cards
- **Comment**: Comentário em um card
- **Workflow**: Cadastro de workflows com nome, cor, estado ativo e identificador externo opcional
- **AiActivity**: Participação de um workflow no card, com atividade, execução, estado e snapshot do nome

### Enums

- **Priority** (urgência de negócio): `CRITICA` = Urgente, `ALTA` = Próxima, `MEDIA` = Normal, `BAIXA` = Pode esperar
- **Só em card do tipo `BUG`**: ambiente, etapa e severidade. Mudar o tipo limpa os três
- **Severity** (gravidade do defeito): `CRITICA`, `ALTA`, `MEDIA`, `BAIXA`

## MCP Server

### Workflows e histórico de IA

O cadastro `/workflows` permite criar, editar e desativar workflows; não dispara automações. O drawer do card permite registrar participações e consultar o histórico. O indicador de robô considera o marcador manual `bot` ou qualquer participação `RUNNING`. Encerrar uma execução não encerra outras execuções do mesmo card.

Contrato MCP para integrações:

1. Use `list_workflows`, `create_workflow` e `update_workflow` para gerenciar o cadastro. `externalId` é opcional e único; `color` usa hexadecimal `#RRGGBB`.
2. Inicie com `start_ai_activity({ cardId, workflowTagId, type, idempotencyKey, runId? })`. `workflowTagId` é o ID retornado pelo cadastro. `type` aceita `CREATED`, `ANALYZED`, `DEVELOPED`, `TESTED` e `REVIEWED`. O estado inicial é `RUNNING`; `status: "COMPLETED"` permite registro direto de conclusão.
3. Encerre usando o ID retornado: `finish_ai_activity({ cardId, activityId, status: "COMPLETED" })`. Também aceita `FAILED` e `CANCELLED`. Consulte com `list_ai_activities({ cardId })`.

Repetições com mesma chave e payload retornam o registro existente. Reutilizar a chave para outra identidade gera conflito; cada tentativa nova exige nova chave. Um resultado terminal não pode ser trocado. Desativar workflow bloqueia novos inícios, mas permite finalizar execuções existentes. Renomear atualiza a tag, preservando o nome original no histórico.

`record_ai_activity({ cardId, type, idempotencyKey, workflowId?, runId? })` permanece compatível e registra conclusão direta. Seu `workflowId` continua sendo o identificador externo legado. Registros antigos são tratados como concluídos, sem inventar datas de início ou atribuição ausente.

No histórico do card, clique em “Workflow não informado” para vincular a atividade a um workflow ativo. A seleção preserva tipo, estado, datas e chave da atividade. Por padrão, altera somente essa atividade. A opção explícita “Aplicar a todas as atividades de [tipo] sem workflow e usar nas próximas” preenche as atividades daquele tipo em todos os cards, inclusive arquivados, e salva o workflow padrão do tipo. Apenas registros sem vínculo, identificador externo ou nome anterior são elegíveis; atribuições anteriores não são substituídas.

Chamadas futuras de `record_ai_activity` sem `workflowId` usam o padrão ativo daquele tipo. Um `workflowId` explícito sempre prevalece, mesmo sem cadastro correspondente. Se o padrão estiver inativo, o registro legado continua aceito sem atribuição. Repetir a chave original após vínculo visual ou aplicação de padrão retorna a mesma atividade; o vínculo posterior não altera a identidade original da operação. Os totais globais de IA permanecem iguais; tags e detalhamento por workflow passam a refletir o vínculo.

O vínculo visual usa `POST /api/cards/:id/ai-activities/:activityId/workflow`, autenticado por sessão Clerk, com `{ "workflowTagId": "ID_DO_CADASTRO", "applyToAll": false }`. `applyToAll` é opcional e assume `false`; `true` aplica ao histórico elegível e define o padrão. Retorna `{ activity, updatedCount, defaultApplied }`. Não permite substituir atribuição explícita nem selecionar workflow inativo.

REST autenticado por sessão Clerk: `GET/POST /api/workflows`, `PATCH /api/workflows/:id`, `GET/POST /api/cards/:id/ai-activities` e `PATCH /api/cards/:id/ai-activities/:activityId`. POST de atividade recebe os mesmos campos de `start_ai_activity`, exceto `cardId`, obtido da URL. PATCH de atividade recebe `{ "status": "COMPLETED" | "FAILED" | "CANCELLED" }`. Respostas de erro: 400 para entrada inválida, 401 sem sessão, 404 para identificador desconhecido e 409 para conflito.

`get_delivery_report` mantém `aiActivities.analyzed/developed/tested` e acrescenta `created`, `reviewed`, `totalCards` e o detalhamento `aiByWorkflow`. Apenas `COMPLETED` conta. Cards são únicos por atividade e no total global; por workflow, um card pode contar em várias linhas. Inclui cards arquivados e não aplica filtro temporal. Legados são agrupados pelo `workflowId` externo quando informado; registros sem atribuição aparecem em “Workflow não informado”. A integração automática exige que cada workflow consumidor envie seus eventos.

O servidor MCP está disponível em `POST|GET|DELETE /api/mcp` e protegido por autenticação Bearer.

### Autenticação

```
Authorization: Bearer <MCP_TOKEN>
```

### Ferramentas Disponíveis

| Ferramenta | Descrição |
|-----------|-----------|
| `list_columns` | Lista todas as colunas com seus cards |
| `create_column` | Cria uma coluna no fim do board (nome + cor hex) |
| `update_column` | Renomeia e/ou troca a cor de uma coluna |
| `move_column` | Reordena a coluna (`index` 0-based) |
| `delete_column` | Exclui a coluna — só se estiver vazia |
| `list_cards` | Lista cards filtrando por coluna, assignee, prioridade, tipo, ambiente, recurso, plataforma, etapa ou severidade |
| `get_card` | Obtém detalhes completos de um card por `id` (com comentários) |
| `get_card_by_code` | Obtém o card pela **chave** (`TI-282`), com comentários |
| `create_card` | Cria um novo card em uma coluna |
| `update_card` | Atualiza campos de um card |
| `move_card` | Move um card para outra coluna/posição |
| `set_card_bot` | Marca/desmarca o card como em operação por um robô |
| `add_comment` | Adiciona um comentário a um card |
| `update_comment` | Edita o texto de um comentário |
| `delete_comment` | Exclui um comentário e os anexos dele (irreversível) |
| `list_users` | Lista todos os usuários |
| `list_labels` | Lista todas as labels |

### Exemplo de Configuração de Cliente MCP

Se você usa uma ferramenta que suporta MCP (como Claude Code), adicione a seguinte configuração ao seu `~/.claude/settings.json` ou arquivo de config MCP:

```json
{
  "mcpServers": {
    "board-kanban": {
      "type": "http",
      "url": "http://localhost:3000/api/mcp",
      "headers": { "Authorization": "Bearer SEU_MCP_TOKEN" }
    }
  }
}
```

Para deploy em produção:

```json
{
  "mcpServers": {
    "board-kanban": {
      "type": "http",
      "url": "https://<seu-dominio>/api/mcp",
      "headers": { "Authorization": "Bearer SEU_MCP_TOKEN_PRODUCTION" }
    }
  }
}
```

### Exemplos de Uso

#### List columns
```bash
curl -X POST http://localhost:3000/api/mcp \
  -H "Authorization: Bearer <MCP_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_columns"}}'
```

#### Create card
```bash
curl -X POST http://localhost:3000/api/mcp \
  -H "Authorization: Bearer <MCP_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc":"2.0",
    "id":1,
    "method":"tools/call",
    "params":{
      "name":"create_card",
      "arguments":{
        "columnName":"A Fazer",
        "title":"Nova tarefa",
        "priority":"ALTA"
      }
    }
  }'
```

## Deployment na Vercel

### Pré-requisitos

1. **Database Gerenciado**: Configure um banco PostgreSQL (Vercel Storage, Neon, Railway, etc.)
2. **Environment Variables**: Defina no painel da Vercel

### Passos

1. **Push para GitHub**:
   ```bash
   git push origin main
   ```

2. **Conectar ao Vercel**: [https://vercel.com/new](https://vercel.com/new)

3. **Configurar Environment Variables** no painel da Vercel:
   - `DATABASE_URL`: Sua string de conexão PostgreSQL gerenciada
   - `MCP_TOKEN`: Gere com `openssl rand -hex 24`

4. **Deploy automático**: Cada push na branch `main` dispara um novo deploy na Vercel automaticamente

5. **Configuração Post-Deploy**:
   - O script `postinstall` executa `prisma generate` automaticamente
   - Você pode executar migrações manualmente via Vercel CLI:
     ```bash
     vercel env pull
     npm run db:migrate
     ```

### Considerações

- A variável `NODE_ENV` é definida como `production` automaticamente pelo Vercel
- Prisma Client é gerado durante o build
- Certifique-se de que a DATABASE_URL aponta para um banco acessível publicamente

## Testes

Execute a suite completa de testes:

```bash
npm test
```

### Cobertura

- ✅ Testes de posicionamento (`src/lib/positions.test.ts`)
- ✅ Testes da camada de domínio (`src/server/cards.test.ts`)
- ✅ Testes de MCP (`src/mcp/server.test.ts`)
- ✅ Testes de REST API (`src/app/api/cards/route.test.ts`)
- ✅ Testes de autenticação MCP (`src/app/api/mcp/route.test.ts`)

Os testes usam **Vitest** com TypeScript suporte integrado.

## Desenvolvimento

### Estrutura de Arquivos

```
board-kanban/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── page.tsx           # Página principal com UI
│   │   └── api/               # Rotas API (REST + MCP)
│   ├── server/                # Domain layer
│   │   ├── cards.ts           # Lógica compartilhada
│   │   ├── cards.test.ts      # Testes da camada
│   │   └── types.ts           # Tipos de input/output
│   ├── mcp/                   # MCP Server
│   │   ├── server.ts          # Construtor do MCP
│   │   └── server.test.ts     # Testes MCP
│   └── lib/                   # Utilitários
│       ├── db.ts              # Cliente Prisma
│       ├── positions.ts       # Lógica de posicionamento
│       └── positions.test.ts  # Testes de util
├── prisma/
│   ├── schema.prisma          # Definição do schema
│   ├── migrations/            # Histórico de migrações
│   └── seed.ts                # Script de seed
├── docker-compose.yml         # Definição do banco local
├── prisma.config.ts           # Config do Prisma 7
└── package.json               # Dependências e scripts

```

### Gerenciar colunas do board

As colunas são editáveis em runtime — não é preciso migração nem seed. Pela UI,
o menu do título de cada coluna renomeia, troca a cor e exclui, o grip ao lado
reordena por drag, e o botão no fim do board adiciona coluna. Pelo MCP/REST:
`create_column`, `update_column`, `move_column` e `delete_column`
(`POST /api/columns`, `PATCH|DELETE /api/columns/:id`).

Uma coluna só é excluída quando está **vazia**: `Card.columnId` tem
`onDelete: Cascade`, então apagar coluna com card apagaria os cards junto — a
API recusa com `409` e diz quantos cards (ativos e arquivados) faltam sair.

### Adicionar um Novo Campo

1. **Atualizar schema** (`prisma/schema.prisma`)
2. **Criar migração**: `npm run db:migrate`
3. **Atualizar tipos** (`src/server/types.ts`)
4. **Atualizar domain layer** (`src/server/cards.ts`)
5. **Atualizar MCP tools** (`src/mcp/server.ts`)
6. **Atualizar UI** conforme necessário
7. **Atualizar testes** para cobrir o novo comportamento

## Troubleshooting

### Erro: "Coluna não encontrada"

Verifique se o board existe no banco:
```bash
npm run db:seed
```

### Erro: "MCP_TOKEN é obrigatório"

Defina a variável de ambiente:
```bash
export MCP_TOKEN="seu-token"
```

### Erro ao conectar com PostgreSQL

Verifique se o contêiner está rodando:
```bash
docker ps | grep postgres
npm run db:up  # Se não estiver rodando
```

### Build falha em produção

Certifique-se de que `DATABASE_URL` está configurado:
```bash
vercel env ls  # Verificar variáveis
```

## Contribuindo

1. Criar uma branch: `git checkout -b feat/sua-feature`
2. Fazer commits atômicos com mensagens claras
3. Executar testes: `npm test`
4. Executar linter: `npm run lint`
5. Push e abrir um PR

## Licença

MIT

## Contato

Para dúvidas ou problemas, abra uma issue no repositório
