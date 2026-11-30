# Refactor profissional e usável —SafeAnchor (2026-11-30)

## Problema

A ideia (uma camada operacional que diz se a embarcação está pronta, o que precisa de atenção e qual é o próximo risco) é válida e já está provada ponta a ponta com API real. O problema é de apresentação e alcance:

1. O casco diz "dados sincronizados com a API" enquanto marinas, prestadores, jobs, viagens, comunidade, IA, feed e "prontidão" são mocks locais; a landing diz "Não precisa criar conta" mas tudo após `/login` é protegido.
2. A "prontidão" tem definições diferentes entre dashboard e detalhe da embarcação; o detalhe recebe `readiness: null`.
3. A troca de persona muda só o menu; sem explicação na UI, parece vazamento de permissão (autorização real é por `role` + isolamento por `Party`).
4. Telas reais (preventiva, templates/execuções de checklist, dashboard de manutenção) existem mas não têm rota; catálogos mock são totalmente navegáveis.
5. O clímax da demo (inspeção → certificado) usa `alert()`/`confirm()` e formulários com texto livre para status/tipo.

Fora isso: docs de arquitetura prescrevem stacks antigas (Next.js/TypeScript/NestJS), e há divergência documentada sobre a duração do JWT (15 min vs 1 h).

## Objetivo

Fazer a aplicação parecer e ser usável como produto profissional **sem inventar subsistemas**, mantendo o roteiro autorizado e a verdade real-vs-mock explícita na interface.

## Não objetivos

- Não trocar React/Vite, Express, Prisma/Postgres, BEM ou MVVM; não adicionar Tailwind, TypeScript, Next.js ou dependências.
- Não criar upload de arquivos, endpoint de prontidão, migration, schema, refresh token, RBAC por módulo ou credencial pública de diretoria.
- Não transformar mocks em APIs reais, nem apagar os mocks; apenas rotulá-los.
- Não mexer em autorização (`authorizeRoles`), isolamento por `Party`, consentimento de pesquisa, nonce ou auditoria além do necessário para texto/UI.
- Não rodar seed/migration contra produção, não versionar `.env`.

## Escopo do MVP

1. **Contrato honesto:** corrigir copy que promete demais (`Intro.jsx`, `AppShell.jsx`) e alinhar docs (`README.md`, `demo-apresentacao.md`, `AGENTS.md`, arquitetura) à stack atual e ao JWT de 15 min.
2. **Jornada real alcançável:** expor rotas e navegação das telas reais órfãs (preventiva, templates, execuções, histórico, dashboard de manutenção), preservando rotas e literais verificados.
3. **Rotulagem dos mocks:** selo "demonstração"/"dados locais" nas áreas mock, mantendo IDs e e-mails que o verificador exige.
4. **Prontidão com uma definição só:** compartilhar o mesmo cálculo e explicação entre dashboard e detalhe, sem backend novo.
5. **Persona autoexplicativa:** aviso visível de que a troca muda só a navegação na demonstração; permissões permanecem por role/Party.
6. **F feedback do clímax:** substituir `alert`/`confirm` da inspeção por estados inline reutilizando `ErrorState`/`SubmitButton`; seletores para status/tipo nos formulários (validação apenas no write path).
7. **Acessibilidade e estados:** foco visível, `aria-expanded`/`aria-controls`, skip link, `aria-live` para loading/erro, `prefers-reduced-motion`, contraste com `#102a43`; usar `ErrorState` nos viewmodels centrais.
8. **Baseline de testes:** testes Node sem dependência nova para helpers puros do frontend e step no CI.

## Restrições verificáveis (red lines)

`verify-demo.mjs` (produção, após deploy) exige: rotas `/`, `/pesquisa`, `/privacidade`, `/login`, `/dashboard`, `/fleet`, `/inspections`, `/director`; strings `LGPD`, `safeanchor.cookieConsent`, `safeanchor.researchConsent`, "Aceitar captura", "Recusar captura", `wa.me`, `mailto:`, três e-mails demo, IDs `prov-carlos`/`marin-costa-azul`; CSS `skeleton`, `skeleton-pulse`, `inline-loader__spin`, `btn__label-busy`, `alert--error`, `#102a43`, `demo-access`, `consent-gate`, `director-panel`; SEO/canonical/ícones/prerender; contagens mínimas por conta e certificado de inspeção; RBAC 403 e recusa de pesquisa 202.

Branch: `feat/professional-refactor` (de `develop`), commits semânticos, PR para `develop` — nunca merge direto em `main`.

## Verificação

Baseline antes das mudanças ( executado em 2026-11-30 ): `npm.cmd run build` no frontend OK, `npm.cmd test` no backend 37 pass / 3 skip, `npm.cmd run verify:local` 21/21. Após cada task: mesmos comandos. Ao final, após deploy: `npm.cmd run verify:demo` (alvo é a produção publicada).
