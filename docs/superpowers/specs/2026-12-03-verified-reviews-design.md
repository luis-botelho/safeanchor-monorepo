# Fatia 2 — Reputação verificada e mobile

Data: 2026-12-03
Branch prevista: `feat/verified-reviews` (a partir de `develop`, após #189 e #190)
Status: proposta para aprovação
Base: `docs/superpowers/specs/2026-12-01-remake-social-design.md` (Fatia 2)

## Por que

A camada social do SafeAnchor hoje é a linha do tempo (Fatia 1, real). O que
ainda falta para parecer produto em uso é reputação: o perfil de prestador mostra
nota, contagem e reviews inventadas em `apps/frontend/src/mock/providers.js`.
O design aprovado só admite avaliação de serviço concluído, com autor dono da
embarcação. Esta fatia implementa exatamente isso e depois fecha o mobile.

## Objetivos

- Dono avalia uma manutenção `COMPLETED` que tenha prestador; uma review por OS.
- Média, contagem e reviews do prestador vêm do banco; nunca há nota fabricada.
- Denúncia de review e moderação na diretoria com `DirectorAction`.
- Migration aditiva (2 tabelas + 1 coluna anulável), sem backfill e sem seed.
- Mobile usável a 360 px, sem dependência nova.

## Não-objetivos

- Fatia 3 (comunidade por marina) — condicionada a sinal de uso.
- Resposta do prestador à review, fotos, edição de review, notificações, ranking.
- Substituir a lista mock de prestadores ou o selo "Demonstração" dela.
- Novas dependências, TypeScript, Next.js, Tailwind, PATCH fora do escopo abaixo.

## Abordagens consideradas

| | A. OS + prestador | B. Inspeção/checklist | C. Link de convite |
|---|---|---|---|
| Âncora | `Maintenance.providerPartyId` | inspetor texto livre | token enviado pelo prestador |
| Verifica transação | sim | parcial (sem conta do prestador) | não |
| Migration | aditiva | nenhuma | tabela de convite |
| Fluxo do dono | escolhe prestador na OS, avalia ao concluir | avalia execução | clica link e avalia |

Escolha: **A**, aprovada pelo usuário. B atribui a uma pessoa que não é conta
real; C fura a regra de transação verificada, que é o motivo da fatia existir.

## Schema (aditivo)

```prisma
model Maintenance {
  // ...campos atuais
  providerPartyId String?
  providerParty   Party? @relation("MaintenanceProvider", fields: [providerPartyId], references: [id])
  review          Review?
  @@index([providerPartyId])
}

model Review {
  id              String  @id @default(cuid())
  authorPartyId   String
  providerPartyId String
  vesselId        String
  maintenanceId   String  @unique
  rating          Int
  comment         String?
  status          String  @default("PUBLISHED") // PUBLISHED | HIDDEN
  createdAt       String

  authorParty   Party       @relation("ReviewAuthor", fields: [authorPartyId], references: [id])
  providerParty Party       @relation("ReviewProvider", fields: [providerPartyId], references: [id])
  vessel        Vessel      @relation(fields: [vesselId], references: [id])
  maintenance   Maintenance @relation(fields: [maintenanceId], references: [id], onDelete: Cascade)
  reports       Report[]

  @@index([providerPartyId, status])
  @@index([authorPartyId])
}

model Report {
  id              String  @id @default(cuid())
  reviewId        String
  reporterPartyId String
  reason          String
  createdAt       String
  resolvedAt      String?

  review ReportReview @relation(fields: [reviewId], references: [id], onDelete: Cascade)

  @@unique([reviewId, reporterPartyId])
  @@index([reviewId])
}
```

Mais as relações inversas em `Party` (`providedMaintenances`, `reviewsWritten`,
`reviewsReceived`) e em `Vessel` (`reviews`). Migration
`20261203000000_add_verified_reviews`, somente `CREATE TABLE`/`ADD COLUMN`.

## Regras

- **Quem avalia:** usuário autenticado cuja Party de embarcação está no seu
  escopo: `vessel.ownerPartyId` em `scope.partyIds` (ou igual a `scope.partyId`
  para ADMIN, que não usa o bypass de escopo). Admin que não é dono recebe
  `403`. `authorPartyId` é sempre a Party da pessoa (`user.partyId`).
- **Quem move a OS:** mesma regra de escopo do item anterior, aplicada ao
  `PATCH /maintenances/:id`.
- **Quando:** manutenção `COMPLETED` (aceitar também `Concluída`, como o
  frontend já faz em `completedStatuses`) e com `providerPartyId` definido.
  Caso contrário `400`.
- **Uma por OS:** `maintenanceId` único; violação vira `409`.
- **Nota:** inteiro 1–5. Comentário opcional, até 1000 caracteres.
- **Quem é prestador:** `User.persona = "SERVICE_PROVIDER"`; o `providerPartyId`
  é o `partyId` desse usuário. Não pode ser igual ao autor.
- **Depois da review:** `PATCH /maintenances/:id` recusa mudar `status` ou
  `providerPartyId` (`409`, "Manutenção já avaliada"); a UI esconde os
  controles. Antes da review não há máquina de estados: qualquer status é
  aceito, inclusive reabrir.
- **"Concluir" grava `COMPLETED`** (valor canônico da API); a UI já reconhece
  os dois valores.
- **Moderação:** review nasce `PUBLISHED`. Denúncia **não** esconde
  automaticamente (evita censura por abuso); diretoria decide `PUBLISHED` ou
  `HIDDEN`. Toda mudança grava `DirectorAction` com antes/depois.
- **Denúncia:** qualquer autenticado, exceto o autor da review e o prestador
  avaliado. Motivo obrigatório (1–500). Repetir a denúncia → `409`. Ao esconder
  (`HIDDEN`), as denúncias pendentes recebem `resolvedAt`; republicar não apaga
  o histórico.
- **Exibição:** só `PUBLISHED` entra em média/contagem. Autor aparece como
  primeiro nome + inicial; nunca e-mail ou telefone.

## API

| Rota | Regra |
|---|---|
| `GET /providers` | autenticado; contas `SERVICE_PROVIDER` (id do Party + nome). Nunca expõe e-mail. |
| `GET /providers/:partyId/reviews` | autenticado; média (1 casa), contagem e reviews `PUBLISHED` do prestador. |
| `PATCH /maintenances/:id` | dono; aceita `status` e `providerPartyId`; valida prestador; `409` se já avaliada. |
| `POST /maintenances/:id/reviews` | dono; regras acima; `201`. |
| `POST /reviews/:id/reports` | autenticado; motivo 1–500; não denuncia a própria review nem a review de si; `201`. |
| `GET /director/reviews` | `DIRECTOR`/`ADMIN`; filtro `status`; inclui denúncias. |
| `PATCH /director/reviews/:id` | `DIRECTOR`/`ADMIN`; `PUBLISHED`/`HIDDEN` + auditoria. |

`POST /maintenances` passa a aceitar `providerPartyId` opcional (mesma
validação do PATCH). `GET /maintenances` e `GET /vessels/:id/maintenances`
passam a incluir `providerPartyId`, `providerName` e `review { id, status }`
para a UI decidir o botão "Avaliar".

## Frontend (MVVM, BEM)

- **Formulário de manutenção:** select opcional "Prestador responsável"
  alimentado por `GET /providers`, enviado no `POST /maintenances`.
- **Lista de manutenção:** item aberto ganha "Concluir" (`PATCH status`);
  item concluído com prestador e sem review ganha "Avaliar" →
  `/maintenance/:id/review` e "Ver prestador".
- **Nova página de review:** nota 1–5 (botões acessíveis, sem componente novo),
  comentário, erro e sucesso; volta para `/maintenance`.
- **Página real do prestador:** `/providers/:partyId` com média, contagem,
  reviews publicadas e botão "Denunciar". É linkada da OS e do dashboard do
  próprio prestador; a lista mock `/service-providers` continua com o selo
  "Demonstração" e não é alterada.
- **Reputação no dashboard do prestador:** o card atual, que mostra
  `4,9 / 32 avaliações` inventadas, é substituído pelo número real com estado
  vazio honesto ("Ainda não há avaliações verificadas"). Nenhuma nota fabricada
  numa conta real.
- **Denúncia:** botão "Denunciar" na página real da review, com motivo; o autor
  e o prestador avaliado não veem o botão.
- **Diretoria:** nova página `/director/reviews` (filtro status, esconder/
  publicar, motivo da denúncia) e item no menu; auditoria já existente mostra
  as ações `UPDATE_REVIEW`.

## Mobile (segunda parte da fatia)

- Auditar breakpoints atuais e corrigir o que quebrar em 360 px.
- Alvos de toque ≥ 44 px (menu, subnav, botões de review e status).
- Linha do tempo, tabelas e cards longos sem overflow horizontal.
- Sem biblioteca nova; só CSS BEM existente e ajustes de markup.

## Testes e verificação

- Backend (`node --test`, fake db no estilo de `activity.routes.test.js`):
  review bloqueada fora do escopo/Party, manutenção não concluída, sem
  prestador, nota inválida, segunda review `409`, média ignora `HIDDEN`,
  denúncia sem motivo e denúncia da própria review, diretoria audita.
- Frontend: teste de helpers (média/estado do botão) no padrão atual.
- `npm.cmd test --prefix apps/backend`, `--prefix apps/frontend`,
  `npm.cmd run build --prefix apps/frontend`, `npm.cmd run verify:local`.
- Produção: `prisma migrate deploy` com `DIRECT_URL` (autorizado), deploy,
  `node scripts/verify-demo.mjs` (157/157 esperado).

## Riscos

- `Maintenance.status` é texto livre; a regra aceita `COMPLETED`/`Concluída` e
  normaliza o resto como não concluído. Padronizar status é tarefa futura.
- Sem reviews reais a média fica vazia — a UI mostra estado honesto, não nota.
- Migration em produção é aditiva; se falhar, nenhuma tabela existente perde
  dado. Rodar `prisma migrate status` antes e `migrate deploy` depois.
- `verify-demo` conta embarcações/manutenções por conta, não reviews; não deve
  mudar, mas será rodado após o deploy.

## Decisões de fechamento (pós builder check)

1. Reviews reais têm página própria (`/providers/:partyId`); a lista mock não é
   convertida e não precisa mapear `prov-carlos` para Party.
2. `POST /maintenances` aceita `providerPartyId` opcional, além do `PATCH`.
3. Depois de avaliada, a OS congela status e prestador (`409`); "Concluir"
   grava `COMPLETED`.
4. "Dono" segue o escopo de acesso existente (inclui organização), não
   `ownerPartyId` estrito; ADMIN não ganha bypass para avaliar.
5. Números fabricados no dashboard do prestador saem; a conta real mostra só
   reputação verificada, com vazio honesto.
6. Denúncia duplicada → `409`; esconder a review marca `resolvedAt` nas
   denúncias pendentes; republicar mantém o histórico.
7. Base é `develop`, que já contém as Fatias 1 (#189 e #190 mergeados em
   2026-12-03).

## O que fica com o construtor

- Nomes de campos de exibição da review e ordem das reviews (mais recentes
  primeiro).
- Textos dos estados vazios e do selo de demonstração.
- Estrutura das páginas de review e da diretoria, seguindo as telas vizinhas.
- Ordem dos comandos de deploy e como registrar a evidência do `verify-demo`.
