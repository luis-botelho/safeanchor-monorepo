# CONTINUE HERE (SafeAnchor)

Para continuar em outro PC com outra IA:

1. Clone o repo e faça checkout da branch `handoff/fatia2-continue` (ou `feat/verified-reviews`).
2. Leia `docs/handoff-fatia2-continue.md` (estado, o que falta, comandos, regras).
3. Diga para a IA: **"começa pai"** e cole o prompt que está em `docs/handoff-fatia2-continue.md`.

Resumo: Fatia 2 (reviews verificados) está implementada e validada localmente; falta aplicar a migration `20261203000000_add_verified_reviews` em produção (com `DATABASE_URL`/`DIRECT_URL`), promover por PR (`feat/verified-reviews` -> `develop` -> `main`) e rodar `node scripts/verify-demo.mjs`.
