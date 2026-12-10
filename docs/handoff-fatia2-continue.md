# Handoff — Fatia 2 (reputação verificada) / continuar em outro PC

Este arquivo é o ponto de retomada para continuar o trabalho com outra IA.
Não contém segredos. Nunca versione `.env`/credenciais.

## Estado atual (confirmado)

- Branch de trabalho: `feat/verified-reviews` (já no GitHub), HEAD em `e06eec9`.
- Branch deste handoff: `handoff/fatia2-continue` (mesmo código + este guia).
- Base técnica: React+Vite + Express + Prisma/PostgreSQL (Supabase), BEM, MVVM. Sem Next/TS/Tailwind/deps novas.
- Fatia 2 (reputação verificada) implementada nas tasks 1–8 e docs da task 9:
  - Schema/migration: `apps/backend/prisma/migrations/20261203000000_add_verified_reviews/migration.sql` (aditiva).
  - Backend: `POST /maintenances/:id/reviews` (review verificada por OS concluída, 1 por OS), `GET /providers/:partyId/reviews`, `POST /reviews/:id/reports` (denúncia, 409 duplicada), `GET/PATCH /director/reviews` + moderação com `DirectorAction` e `resolvedAt`.
  - Frontend: selecionar prestador na OS, concluir, avaliar, perfil real `/providers/:partyId`, denúncia, diretoria `/director/reviews`.
  - Docs atualizados: `AGENTS.md`, `README.md`, `docs/demo-apresentacao.md`, `docs/security-hardening.md`.

## Validação local (última execução)

- `npm.cmd test --prefix apps/backend` => 71 testes, **68 pass, 0 fail, 3 skip** (integração).
- `npm.cmd test --prefix apps/frontend` => **15/15 pass**.
- `npm.cmd run build --prefix apps/frontend` => OK (prerender concluído).
- `npm.cmd run verify:local` => **21/21**.
- `node scripts/verify-demo.mjs` => só faz sentido após deploy (produção atual esperada 157/157).

## O que falta (ordem)

1. **Aplicar migration em produção (bloqueio; requer credenciais do mantenedor)**
   - Precisa de `DATABASE_URL` e `DIRECT_URL` do Supabase (não versionar, não logar).
   - Comandos (PowerShell, na pasta do repo):
     - `cd apps/backend`
     - `$env:DATABASE_URL="..."; $env:DIRECT_URL="..."`
     - `npx prisma migrate status`
     - `npx prisma migrate deploy`
     - `npx prisma migrate status` (confirmar aplicada)
   - Migration alvo: `20261203000000_add_verified_reviews`.
   - Não rodar seed. Não reintroduzir `/__setup`/`SETUP_TOKEN`.

2. **PR e promoção (sem merge direto em main)**
   - Abrir PR `feat/verified-reviews` -> `develop`, aguardar CI verde, merge.
   - Abrir PR `develop` -> `main`, aguardar CI/deploy (Pages + Vercel).

3. **Validação de produção**
   - `node scripts/verify-demo.mjs` (esperado **157/157**).
   - Smoke manual: login demo -> manutenção -> concluir OS com prestador -> avaliar -> `/providers/:partyId` mostra média real -> denúncia -> diretoria oculta/republica (credencial de diretoria é fora do repo).

## Regras/guardrails (não quebrar)

- Não quebrar `scripts/verify-demo.mjs` (157 checks; strings fixas: `prov-carlos`, `marin-costa-azul`, `#102a43`, `demo-access`, `consent-gate`, `director-panel`) nem `verify:local` (21).
- `/service-providers` (catálogo mock) e selo "Demonstração" intactos. Fatia 3 (comunidade) fora.
- Reviews: só OS concluída com prestador; 1 por OS; média calculada na leitura; nunca dado fabricado.
- Autorização por role/Party no backend; ADMIN sem bypass de dono.
- CORS produção só `https://luis-botelho.github.io`. JWT 15 min, sem refresh.
- Commits semânticos, PRs por `develop` -> `main`.

## Arquivos-chave

- Plano: `docs/superpowers/plans/2026-12-03-verified-reviews.md`
- Spec: `docs/superpowers/specs/2026-12-03-verified-reviews-design.md`
- Gate demo: `scripts/verify-demo.mjs`
- Roteiro: `docs/demo-apresentacao.md`
- Contexto operacional: `AGENTS.md`, `docs/handoff-freeze.md`

## Prompt pronto para a próxima IA

Copie e cole isto no novo PC (depois de clonar):

> Leia `docs/handoff-fatia2-continue.md`, `AGENTS.md` e `docs/superpowers/plans/2026-12-03-verified-reviews.md`. Estamos no branch `feat/verified-reviews` (Fatia 2 reviews verificados, tasks 1-8 + docs prontas, testes locais passando). Falta: aplicar migration `20261203000000_add_verified_reviews` em produção (vou fornecer DATABASE_URL/DIRECT_URL), abrir PR feat/verified-reviews->develop e depois develop->main, e rodar `node scripts/verify-demo.mjs` (esperado 157/157). Não versione segredos, não rode seed, não faça merge direto em main. Começa pela confirmação da migration.
