# Remake para uso real — atividade, reputação e personas

Data: 2026-12-01
Branch: `feat/real-usage-remake` (a partir de `feat/professional-refactor`)
Status: proposta para aprovação

## Por que

O SafeAnchor hoje é honesto, mas ainda parece demo: comunidade, marketplace,
prestadores, marinas, eventos, viagens e o feed do dashboard são mock em
memória/constantes. O objetivo é fazer a aplicação parecer (e funcionar como)
um produto em uso real, com uma camada social que não dependa de massa crítica,
e depois lapidar a experiência mobile.

Personas pesquisadas (fontes em `docs/superpowers/specs/2026-12-01-remake-sources.md`):

- **Ricardo, proprietário (OWNER):** 2–4 usos/semana; quer não ser surpreendido
  por falha, documento vencido ou custo; confia em autor, data, anexo e status.
- **Carlos, prestador (SERVICE_PROVIDER):** uso diário; quer provar o que fez
  (OS, hora, peça, aprovação) e ser escolhido sem indicação.
- **Gestão de marina (MARINA):** uso diário na alta; quer pendência operacional
  (vaga, documento, OS), não timeline.

Pesquisa de uso real (Dockwa, Snag-A-Slip, Boatyard, Fleetio, ActiveCaptain,
Navily, Strava, Nextdoor, G2/Capterra, fóruns náuticos) converge em três pontos:

1. **Single-player primeiro.** O app precisa valer sozinho: horas de motor,
   documentos, inspeções e histórico conferível. É o motivo de abrir toda semana.
2. **Review só com transação verificada.** ActiveCaptain exige ≥10 reviews/ano
   para o selo; Dockwa manda review de marina para o Marinas.com. Review sem
   serviço registrado vira ruído e fraude.
3. **Feed aberto sem massa nasce morto.** Conteúdo tem que ser derivado do uso,
   não criado do zero. Strava só tem 31% de motivação social; Nextdoor é grafo
   de bairro, não feed de app.

## Objetivos

- Toda tela "social" abre com conteúdo real ou derivado; nenhuma tela vazia.
- Cada número exibido é rastreável a um registro com autor, data e origem.
- O uso normal (manutenção, inspeção, documento) alimenta a camada social.
- Mobile usável depois, sem reescrever telas nem adicionar dependências.

## Não-objetivos

- Feed global aberto, curtidas, seguidores, mensagens diretas, @menções, fotos
  de usuário, push, ranking ou gamificação.
- Substituir Google/WhatsApp como destino de reputação.
- Marketplaces, eventos e viagens reais nesta fase.
- Novas dependências, Next.js, TypeScript ou Tailwind.
- Rodar migration contra produção sem autorização explícita.

## Abordagens consideradas

| | A. Feed real persistido | B. Atividade/reputação derivada | C. Comunidade por convite |
|---|---|---|---|
| Dia 1 | vazio | preenchido pelo uso | trancado até convite |
| Custo | alto (autoria, mídia, moderação, migration) | baixo/médio | alto (grupos, curadoria) |
| Risco de deserto | alto | baixo | alto |
| Encaixe náutico | fraco | forte | médio |

**Escolha: B.** A camada social nasce do que já é real (manutenção, inspeção,
documento) e só admite review após serviço concluído. A (feed) e C (comunidade)
ficam documentadas como fatias futuras, condicionadas a sinal de uso.

## Desenho aprovado (proposta)

### Fatia 1 — Linha do tempo real (sem schema novo)

- **API:** `GET /activity` (escopo por Party, como `accessScopeService.js`) e
  `GET /vessels/:id/activity`, agregando `Maintenance`, `Inspection` e
  `Document` em eventos com `type`, `title`, `actor`, `occurredAt`, `status`,
  `link`.
- **Frontend:** o bloco "Atividade recente" do dashboard e a aba "Atividade" da
  embarcação passam a ler a API. O feed mock de `mock/activity.js` sai do
  dashboard.
- **Perfil do prestador:** passa a mostrar serviços e avaliações existentes
  apenas se houver fonte real; enquanto não houver, exibe "perfil de
  demonstração" (sem inventar nota).
- **Personas:** contas demo continuam reais; a navegação por persona é rotulada
  como demonstração. Nada de autor fictício em conteúdo apresentado como real.
- **Zero migration.** Reusa modelos e isolamento por Party.

### Fatia 2 — Reputação verificada (exige autorização de migration)

- Modelo `Review`: `id`, `authorPartyId`, `providerPartyId`, `vesselId`,
  `maintenanceId` único (uma review por serviço), `rating` 1–5, `comment`,
  `status` (`PUBLISHED`/`HIDDEN`/`REPORTED`), `createdAt`.
- Modelo `Report`: `id`, `reviewId`, `reporterPartyId`, `reason`, `createdAt`,
  `resolvedAt`.
- Regra: só avalia serviço `COMPLETED` em que o autor é dono da embarcação.
- Moderação na diretoria com `DirectorAction` (ator, alvo, antes/depois).
- Perfil público do prestador: média, contagem e reviews publicadas.
- **Bloqueada** até autorização explícita para criar/aplicar a migration.

### Fatia 3 — Comunidade de marina (só com sinal)

- Tópicos por marina, entrada por convite, semeadura manual.
- Só avança se a Fatia 2 mostrar consulta real a perfil de prestador.

## Privacidade e confiança

- Localização em granularidade grossa (cidade/marina), nunca trilha ou tempo real.
- Evento de embarcação é privado às Parties; review é pública com opt-in.
- Nada de telefone/e-mail de terceiros em conteúdo social.
- Toda tela com dado semeado carrega selo "Demonstração" e estado vazio honesto.
- Não fabricar avaliação de prestador/marina real nem contador de usuários.

## Critérios de aceite (Fatia 1)

- Dashboard e aba da embarcação mostram ≥3 eventos reais na primeira visita.
- Todo evento tem data e link para o registro de origem; autor aparece quando registrado (hoje, só inspeção).
- Nenhum texto "fica salvo apenas nesta sessão" na linha do tempo.
- `verify:local` continua 21/21 e `verify-demo` não perde strings/rotas exigidas.

## Mobile (fatia posterior)

- Auditoria de breakpoints existentes, alvos de toque ≥44 px, sidebar/menu já
  acessível, tabelas com rolagem horizontal, linha do tempo legível em 360 px.
- Sem biblioteca nova; BEM e CSS atuais.

## Riscos

- Migration em produção (Fatia 2) pode afetar contagens fixas do `verify-demo`.
- `Maintenance`/`Inspection` podem não registrar quem executou; nesse caso a
  Fatia 1 mostra o ator disponível e a Fatia 2 ganha campo + backfill.
- Reviews de app são enviesadas para extremos; validar jobs com 5–8 entrevistas
  antes de investir na Fatia 2.
