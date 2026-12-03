<div align="center">

# SafeAnchor — Frontend

**Interface em React 19 + Vite 7 para o MVP de apresentacao do SafeAnchor**

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=flat&logo=vite&logoColor=white)
![React Router](https://img.shields.io/badge/react--router-dom-v7-CA4245?style=flat&logo=reactrouter&logoColor=white)
![CSS BEM](https://img.shields.io/badge/CSS-BEM-264DE4?style=flat)
![Status](https://img.shields.io/badge/status-MVP%20funcional-2ECC71?style=flat)

</div>

---

## Sobre

Interface do SafeAnchor: gestao de frotas, manutencao, inspecoes, checklists,
marinas e dashboard por persona. Arquitetura MVVM com ViewModels isolando a logica
de negocio da camada de apresentacao.

> Este README documenta **o que**, **como** e **por que**. As decisoes tecnicas ficam
> registradas para a fase oral — nao so "funciona", mas "funciona e eu sei explicar".

## Sumario

- [Arquitetura](#arquitetura)
- [Stack](#stack)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Como rodar](#como-rodar)
- [Acessos de demonstracao](#acessos-de-demonstracao)
- [Fluxo de dados](#fluxo-de-dados)
- [Modulos implementados](#modulos-implementados)
- [Sistema visual e loading](#sistema-visual-e-loading)
- [Decisoes tecnicas](#decisoes-tecnicas)
- [Deploy](#deploy)
- [Roadmap](#roadmap)

---

## Arquitetura

O frontend segue o padrao **MVVM (Model-View-ViewModel)**:

```mermaid
flowchart LR
    A[PageViews<br/>(views/)] -->|chama| B[use*ViewModel hooks<br/>(viewmodels/)]
    B -->|recarrega| C[Services<br/>(services/)]
    C -->|HTTP| D[(Backend API)]
    C -->|catalogos| E[(Mock Data)]
```

| Camada | Responsabilidade |
|---|---|
| `views/` | Paginas (PageViews) — composicao de componentes |
| `viewmodels/` | Hooks `use*` que encapsulam logica de negocio |
| `services/` | Camada de dados — API nos modulos core, mock nos catalogos |
| `components/` | Componentes compartilhados (AppShell, Formularios, Cards) |
| `context/` | React Context (autenticacao) |
| `router/` | AppRouter + AppShell (navegacao por persona) |

---

## Stack

- **React 19** — UI library
- **Vite 7** — dev server e build
- **react-router-dom v7** — roteamento SPA com basename dinamico
- **CSS puro com BEM** — um único `src/styles/global.css`, com tokens semânticos
- `fetch` nativo para comunicacao com a API (sem lib de requisicao)

---

## Estrutura de pastas

```text
apps/frontend/
├── public/
├── src/
│   ├── components/
│   │   ├── AppShell.jsx               # shell de navegacao por persona
│   │   ├── DirectorRoute.jsx          # guard por roleKey (DIRECTOR/ADMIN)
│   │   ├── ProtectedRoute.jsx         # guard de autenticacao
│   │   ├── VesselForm.jsx             # formulario de embarcacoes
│   │   ├── MaintenanceForm.jsx        # formulario de manutencao
│   │   ├── ChecklistTemplateForm.jsx  # formulario de template
│   │   ├── ChecklistExecutionForm.jsx # formulario de execucao
│   │   ├── DocumentForm.jsx           # formulario de documento
│   │   ├── InspectionCard.jsx         # card de inspecao
│   │   ├── StatusBadge.jsx            # badge de status
│   │   ├── ReadinessGauge.jsx         # gauge de prontidao
│   │   ├── PageHeader.jsx             # cabecalho de pagina
│   │   ├── EmptyState.jsx             # estado vazio
│   │   ├── ErrorState.jsx             # erro com mensagem e ação
│   │   ├── Skeleton.jsx               # skeleton + região com aria-busy
│   │   ├── PageSkeletons.jsx          # skeletons por contexto de tela
│   │   ├── LoadingFallback.jsx        # fallback de telas secundárias
│   │   ├── SubmitButton.jsx           # submit com disabled/aria-busy/spinner
│   │   ├── InlineSpinner.jsx          # spinner decorativo de ação
│   │   ├── Icon.jsx                   # icones SVG
│   │   └── ...                        # outros componentes
│   ├── context/
│   │   └── AuthContext.jsx            # login/cadastro via API e sessao JWT
│   ├── mock/
│   │   ├── vessels.js                 # embarcacoes simuladas
│   │   ├── maintenances.js            # manutencoes simuladas
│   │   ├── inspections.js             # inspecoes simuladas
│   │   └── ...
│   ├── router/
│   │   ├── AppRouter.jsx              # rotas da aplicacao
│   │   └── AppShell.jsx               # shell com sidebar por persona
│   ├── services/
│   │   ├── api.js                     # fetch + token JWT (VITE_API_URL)
│   │   ├── authService.js             # register/login/me (roleKey por role)
│   │   ├── researchConsent.js         # aceite/recusa versionado (localStorage)
│   │   ├── directorService.js         # chamadas /director/* (API)
│   │   ├── vesselService.js           # embarcacoes via API
│   │   ├── maintenanceService.js      # manutencao via API
│   │   ├── documentService.js         # documentos via API + status por validade
│   │   ├── inspectionService.js       # inspecoes via API + checklist padrao
│   │   ├── dashboardService.js        # prontidao calculada a partir da API
│   │   ├── checklistTemplateService.js
│   │   ├── checklistExecutionService.js
│   │   ├── maintenanceDashboardService.js
│   │   ├── moduleService.js           # modulos disponiveis
│   │   └── ...                        # catalogos ainda em mock
│   ├── viewmodels/
│   │   ├── useVesselsViewModel.js
│   │   ├── useCreateVesselViewModel.js
│   │   ├── useEditVesselViewModel.js
│   │   ├── useMaintenancesViewModel.js
│   │   ├── useMaintenanceDashboardViewModel.js
│   │   ├── useInspectionViewModel.js
│   │   ├── useCreateDocumentViewModel.js
│   │   ├── useChecklistTemplatesViewModel.js
│   │   ├── useChecklistExecutionViewModel.js
│   │   └── ...
│   ├── seo/
│   │   ├── pageMeta.js                # fonte unica de titulo/OG/canonical/JSON-LD
│   │   └── SeoRoute.jsx               # aplica metadados ao trocar de rota
│   ├── views/
│   │   ├── LoginPage.jsx
│   │   ├── DirectorDashboardPage.jsx  # /director (em develop)
│   │   ├── DirectorResponsesPage.jsx  # /director/responses
│   │   ├── DirectorUsersPage.jsx      # /director/users
│   │   ├── DirectorAuditPage.jsx      # /director/audit
│   │   ├── RegisterPage.jsx
│   │   ├── DashboardPage.jsx
│   │   ├── FleetPage.jsx
│   │   ├── VesselDetailPage.jsx
│   │   ├── MaintenancePage.jsx
│   │   ├── DocumentsPage.jsx
│   │   ├── CreateDocumentPage.jsx
│   │   ├── InspectionsPage.jsx
│   │   ├── NewInspectionPage.jsx
│   │   ├── InspectionDetailPage.jsx
│   │   ├── ChecklistTemplatesPage.jsx
│   │   ├── MarinasPage.jsx
│   │   └── ...                       # 40+ paginas
│   ├── styles/
│   │   └── *.css                      # BEM global
│   ├── App.jsx
│   └── main.jsx                       # BrowserRouter com basename
├── scripts/
│   ├── prerender.mjs                  # HTML publico, robots.txt e sitemap.xml
│   └── generate-brand-assets.mjs      # favicon, manifest e og-image
├── vite.config.js                     # base via VITE_BASE_URL
└── package.json
```

---

## Como rodar

```bash
cd apps/frontend
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:3001
npm run dev
```

Aplicacao em `http://localhost:5173`. **O backend precisa estar rodando** em
`http://localhost:3001` para autenticacao e dados reais.

```bash
npm run build    # vite build + node scripts/prerender.mjs (HTML publico, robots e sitemap)
npm run preview  # previsualiza o build
```

> Nao ha script de lint neste projeto (sem ESLint configurado). Ver
> [`../../docs/seo.md`](../../docs/seo.md) para o contrato de SEO e os assets de
> marca gerados por `npm run generate:assets`.

Build local validado no Windows (dentro de `apps/frontend`, com `npm.cmd`):

```powershell
$env:VITE_BASE_URL="/safeanchor-monorepo/"
$env:VITE_API_URL="https://safeanchor-monorepo.vercel.app"
$env:VITE_RESEARCH_WHATSAPP="5524992772357"
npm.cmd run build
```

### Variaveis de build e privacidade

- `VITE_API_URL`: URL da API; no GitHub Pages vem da variavel de repositorio.
- `VITE_RESEARCH_WHATSAPP`: numero somente com digitos (`55` + DDD + numero).
  Quando preenchido, aparece o botao flutuante `WhatsAppButton` em todas as
  paginas e o link "Enviar por WhatsApp" na confirmacao da pesquisa.
- `VITE_RESEARCH_INBOX`: destino do link manual de e-mail na confirmacao.

A rota publica `/privacidade` traz a politica de privacidade/LGPD e permite
alterar ou revogar a decisao de captura da pesquisa. O `CookieNotice` avisa
sobre o armazenamento local (sessao, rascunho da pesquisa e o proprio aceite).
`/pesquisa` começa com **"Aceitar captura"** ou **"Recusar captura"**: com aceite
(`safeanchor.researchConsent`, versao `2026-11-26`) respostas, perfil e contato
opcional sao enviados a `/research` e analisados pela diretoria; com recusa nada
e enviado ao servidor e o resumo fica so no navegador, com compartilhamento
manual por WhatsApp/e-mail. `safeanchor.cookieConsent` registra apenas que o
aviso foi lido. Nao ha cookies de rastreamento, analytics ou publicidade; o
WhatsApp e sempre link `wa.me`, nunca envio automatico.

---

## Acessos de demonstracao

A tela `/login` mostra o bloco **"Acessos de demonstracao"**: um clique em
Proprietario, Prestador ou Marina preenche e-mail e senha. **Nao** ha picker de
persona — as contas existem de verdade na API de producao e foram criadas via
`/auth/register`.

| Botao | Conta | Senha | Persona | Role na API |
|---|---|---|---|---|
| Proprietario | `demo@safeanchor.app` | `demo123` | `OWNER` | `USER` |
| Prestador | `carlos@tecno.boat` | `demo123` | `SERVICE_PROVIDER` | `USER` |
| Marina | `gestao@marinacostaazul.com` | `demo123` | `MARINA` | `USER` |
| (sem botao, legado) | `demo@safeanchor.test` | `demo123456` | `OWNER` | `USER` |

Nao ha botao de diretoria: `/director` exige conta `DIRECTOR` provisionada fora
do repositorio. Depois do preenchimento, o botao **Entrar** chama `/auth/login`
(JWT de curta duracao mantido apenas em memoria). A persona vem do usuario
autenticado e define apenas a navegacao: a autorizacao e por `role` (as contas
publicas sao `USER`) e o isolamento por `Party`. Trocar a persona no login nao concede
permissoes extras. O login com role `DIRECTOR` direciona para `/director`.

A area da diretoria (publicada) tem `/director`,
`/director/responses`, `/director/users` e `/director/audit`. O componente
`DirectorRoute` exige `roleKey` `DIRECTOR` ou `ADMIN`; no backend as mesmas
rotas usam `authorizeRoles("DIRECTOR","ADMIN")`. Lá a diretoria filtra respostas
por status/perfil/cidade, registra decisao/status, altera papel/persona de
usuarios e consulta auditoria minima (ator, alvo, acao, antes/depois e data —
nunca senha ou token).

Cada conta enxerga dados proprios: `demo@safeanchor.app` e
`demo@safeanchor.test` tem 3 vessels, 5 maintenances, 5 documents, 4 inspections
(1 concluida com certificado), 1 preventive e 1 checklist execution;
`carlos@tecno.boat` e `gestao@marinacostaazul.com` tem 2 vessels, 2 maintenances,
2 documents, 1 inspection concluida, 1 preventive e 1 execution. O template
global e "Checklist de segurança — demo".

API real: auth, vessels, maintenances, documents, inspections, activity,
preventive-maintenances, checklist templates/executions e research. Mock/localStorage:
marinas, prestadores, jobs, eventos, viagens, locacoes, marketplace,
comunidade, academy e IA, além do indicador de "prontidao" do dashboard
(a API nao expoe `readiness`; a linha do tempo usa `/activity`). O roteiro autorizado
esta em [`../../docs/demo-apresentacao.md`](../../docs/demo-apresentacao.md).

---

## Fluxo de dados

```mermaid
flowchart LR
    U["Usuario"]

    subgraph F["Frontend React (MVVM)"]
        V["PageViews"]
        VM["ViewModels"]
        S["Services"]
        M[("Mock Data")]
    end

    subgraph B["Backend Express"]
        R["Routes"]
        C["Controllers"]
        SR["Services"]
        P["Prisma"]
    end

    DB[("PostgreSQL Supabase")]

    U -->|"navega"| V
    V -->|"chama hooks"| VM
    VM -->|"recarrega dados"| S
    S -->|"catalogos"| M
    S -->|"HTTP"| R
    R --> C --> SR --> P --> DB
    DB --> P --> SR --> C --> R
    R -.->|"response"| S
    S -->|"dados"| VM
    VM -->|"estado atualizado"| V
    V -->|"renderiza"| U
```

`use*ViewModel` concentra o estado (dados, loading, erro) e expoe funcoes
(`create`, `update`, `delete`). As PageViews apenas orquestram: decidem o que
renderizar e passam os dados adiante.

O `api.js` guarda o token JWT, envia `Authorization: Bearer <token>` e dispara o
evento `auth:unauthorized` em respostas 401; o `AuthContext` limpa a sessao. Como
`/auth/register` nao devolve token, o cadastro chama register e login em
sequencia para abrir a sessao.

---

## Modulos implementados

### Conectados ao backend real

| Modulo | Service | ViewModel | Status |
|---|---|---|---|
| Autenticacao | `authService.js` / `api.js` | `AuthContext` | Funcional |
| Embarcacoes | `vesselService.js` | `useVesselsViewModel` | Funcional |
| Manutencao | `maintenanceService.js` | `useMaintenancesViewModel` | Funcional |
| Dashboard manutencao | `maintenanceDashboardService.js` | `useMaintenanceDashboardViewModel` | Funcional |
| Manutencao preventiva | `preventiveMaintenanceService.js` | `usePreventiveMaintenanceViewModel` | Funcional |
| Checklist templates | `checklistTemplateService.js` | `useChecklistTemplatesViewModel` | Funcional |
| Checklist execucoes | `checklistExecutionService.js` | `useChecklistExecutionViewModel` | Funcional |
| Documentos | `documentService.js` | `useCreateDocumentViewModel` | Funcional (sem upload) |
| Inspecoes | `inspectionService.js` | `useInspectionViewModel` | Funcional |
| Dashboard | `dashboardService.js` + `activityService.js` | pagina `DashboardPage` | Dados reais; feed derivado de registros |
| Diretoria | `directorService.js` | `useDirectorViewModel` | Em `develop`: respostas, insights, usuarios e auditoria via API |
| Pesquisa | `researchService.js` / `researchConsent.js` | `useResearchViewModel` | Em `develop`: captura so com aceite versionado (`2026-11-26`) |

### Com dados mock (demonstracao)

| Modulo | Service | Status |
|---|---|---|
| Marinas | `marinaService.js` | Mock |
| Marketplace | `marketplaceService.js` | Mock |
| Comunidade | `communityService.js` | Mock |
| Eventos | `eventService.js` | Mock |
| Academy (treinamento) | `academyService.js` | Mock |
| Jobs & Crew | `jobsService.js` | Mock |
| Trip Planner | `tripService.js` | Mock |
| IA | `aiService.js` | Mock |

> `documentService.js` e `inspectionService.js` adaptam o formato da API ao
> formato esperado pelas views e calculam status/prontidao no cliente. A API nao
> fornece um campo `readiness`; a linha do tempo de atividades usa `GET /activity`.
> Nos modulos core a fonte e a API de producao; os catalogos da tabela acima
> leem `src/mock/`/localStorage e nao devem ser apresentados como dados reais.

---

## Sistema visual e loading

O tema **Maritime Precision** vem da referência
`stitch_safeanchor_maritime_ux_architecture/` e vive em `src/styles/global.css`
como tokens: Light Mist `#F2F6F5`, Deep Ocean Navy `#102A43`, Abyss Teal
`#123C43`, Sea Teal `#167D83`, bordas hairline de 1 px e raio 4 px. Não há
Tailwind, lib de ícones ou lib de animação. O contrato completo está em
[`../../docs/visual-system.md`](../../docs/visual-system.md).

| Componente | Quando usar |
|---|---|
| `Skeleton` / `SkeletonRegion` | formas internas; a região avisa leitores de tela com `aria-busy` + `.sr-only` |
| `PageSkeletons` | dashboard, grid de embarcações, lista, tabela e detalhe — a mesma geometria da tela final |
| `LoadingFallback` | telas secundárias e validação de sessão (`ProtectedRoute`) |
| `ErrorState` | falha com explicação e botão de nova tentativa |
| `SubmitButton` | ações assíncronas: `disabled`, `aria-busy`, spinner e rótulo estável |

Os blocos `.consent-gate*` (aceite/recusa da pesquisa) e `.director-*`
(painéis, listas e auditoria da diretoria) usam os mesmos tokens BEM; as regras
estão em [`../../docs/visual-system.md`](../../docs/visual-system.md).

Regras que o próximo agente precisa preservar:

1. Skeleton só para layout conhecido (1–10 s). Botão/input/modal/toast não
   recebem skeleton — usam `SubmitButton`/`InlineSpinner`.
2. `ErrorState` e `EmptyState` encerram a espera com uma saída clara, nunca com
   parágrafo solto ou tela presa em "Carregando...".
3. Pulse do skeleton tem 2 ciclos finitos; `fade-in`, `survey-in` e
   `whatsapp-card-in` só rodam sob `prefers-reduced-motion: no-preference`.
4. `transition: all` foi banido: animar apenas `color`, `background-color`,
   `border-color`, `box-shadow`, `opacity` e `transform`.
5. Validação local: `npm.cmd run build` dentro de `apps/frontend` com
   `VITE_BASE_URL`, `VITE_API_URL` e `VITE_RESEARCH_WHATSAPP`.

---

## Decisoes tecnicas

- **MVVM em vez de tudo no componente.**
  As PageViews ficam limpas — so compoem e delegam. A logica de negocio vive
  nos ViewModels (`use*ViewModel`) e e reutilizavel entre paginas.

- **Services como adaptadores.**
  Catalogos ainda leem arquivos de mock, enquanto os modulos core chamam a API.
  `documentService` e `inspectionService` convertem o contrato do backend no
  formato que as views ja esperavam — nada nos ViewModels precisou mudar.

- **CSS BEM centralizado em `global.css`.**
  Como o projeto não usa módulos CSS nem Tailwind, todos os estilos ficam em um
  único arquivo organizado por seções e tokens semânticos. Isso facilita
  localizar uma classe por nome BEM e manter o tema consistente entre telas.

- **AppShell com navegacao por persona.**
  O `AppShell` renderiza itens de navegacao diferentes conforme a `persona` do
  usuario autenticado (`OWNER`, `SERVICE_PROVIDER`, `MARINA`), obtida do `/auth/me`.
  Para `roleKey` `DIRECTOR`/`ADMIN`, renderiza o menu da diretoria; `DirectorRoute`
  bloqueia o acesso a quem nao tem esse role. Persona escolhe menu, role autoriza.

- **VITE_BASE_URL para SPA no GitHub Pages.**
  O `base` do Vite e lido de `import.meta.env.VITE_BASE_URL`, setado no CI.
  O `BrowserRouter` usa `basename` dinamico para rotas corretas em subpath.

- **404.html como fallback.**
  O build gera `404.html` com `noindex` e o deploy no GitHub Pages o entrega como
  fallback, para que rotas do react-router funcionem direto na URL.
- **SEO sem SSR.**
  `src/seo/pageMeta.js` e a fonte unica de titulo, descricao, canonical, Open
  Graph e JSON-LD; `scripts/prerender.mjs` grava HTML estatico para `/`,
  `/pesquisa/` e `/privacidade/`, além de `robots.txt` e `sitemap.xml`. As rotas
  privadas ficam com `noindex`. Detalhes em `../../docs/seo.md`.

---

## Deploy

O frontend e deployado automaticamente via **GitHub Actions** no branch `main`:

1. `npm run build` (Vite + prerender das rotas publicas)
2. Gera `dist/404.html`, `dist/robots.txt`, `dist/sitemap.xml` e os assets de marca
3. Deploy via `actions/upload-pages-artifact` + `actions/deploy-pages`

**URL:** https://luis-botelho.github.io/safeanchor-monorepo/

A API e https://safeanchor-monorepo.vercel.app (`/health`). O CORS de producao
aceita somente `https://luis-botelho.github.io`: um frontend local nao deve
apontar para a API publica. Deep links no Pages (`/login`, `/pesquisa`,
`/privacidade`, `/director/*`) respondem `404` com o HTML da SPA — comportamento
esperado do fallback. O JWT dura 15 min, fica apenas na memoria da aba e nao ha
refresh; ao recarregar ou expirar, faca login novamente. A diretoria, o
consentimento e o SEO estao publicados em `main`; a
validacao final fechou 157/157 checks.
Apresente sempre a producao: o Preview da Vercel usa Neon temporario que expira
em `2026-11-29T14:19:24Z`.

---

## Roadmap

- [x] Arquitetura MVVM com ViewModels
- [x] Navegacao por persona (AppShell)
- [x] Autenticacao real (login + cadastro + JWT via API)
- [x] Modulo de embarcacoes (CRUD via API + prontidao calculada)
- [x] Modulo de manutencao (agenda + dashboard via API)
- [x] Modulo de checklists (templates + execucoes via API)
- [x] Modulo de inspecoes via API (criacao, detalhe e checklist)
- [x] Modulo de documentos via API (cadastro, listagem e validade)
- [x] Dashboard com prontidao calculada a partir da API
- [x] Deploy no GitHub Pages
- [x] CI com build (sem lint configurado)
- [x] Tema Maritime Precision e skeletons com acessibilidade (em produção, PR #177)
- [x] Area da diretoria com guard por `roleKey` e paginas `/director/*`
- [x] Consentimento explicito e versionado da pesquisa, revisavel em `/privacidade`
- [x] Prerender de rotas publicas e metadados centralizados em `pageMeta.js`
- [ ] Conectar marinas ao backend
- [ ] Conectar marketplace ao backend
- [ ] Upload de arquivos de documentos
- [ ] Testes automatizados de componentes
- [ ] PWA para uso offline em campo
- [ ] Notificacoes em tempo real

---

<div align="center">

Desenvolvido por **Luis Botelho** · [GitHub](https://github.com/luis-botelho) · [LinkedIn](https://linkedin.com/in/luis-botelho)

</div>
