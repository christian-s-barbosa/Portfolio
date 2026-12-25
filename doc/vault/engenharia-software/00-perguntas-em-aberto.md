---
titulo: Perguntas em Aberto
tipo: indices
status: em uso
---

# Perguntas em Aberto (decidir / documentos)

> Índice central das decisões pendentes do Portfolio. Cada fase/doc de
> engenharia referencia este arquivo em vez de duplicar as perguntas.
> `Resolvida` = já decidida. `Aberta` = aguarda decisão.

## Abaixo — todas as pendências

### PQ-01 — Escopo do painel administrativo além de projetos (CV e textos das seções)
- **Status:** Resolvida ^pq-01
- **Tipo:** Requisito (Fase 1 / Fase 2)
- **Impactos:** [[01-requisitos]] (`RF-11`, `RF-12`, `RB-01`, `RNF-08`, `Escopo`), fluxos da Fase 2 e modelagem da Fase 3.
- **Pergunta:** No MVP, o painel administrativo vai gerenciar apenas projetos, projetos + upload de CV em PDF, ou também textos das seções Sobre/Trajetória e Habilidades?
- **Decisão:** No MVP, o painel administrativo gerencia **projetos + upload/gestão do CV em PDF** (além da caixa de entrada do formulário definida em `PQ-03` e exportação de backup em `PQ-09`); textos estáticos de Hero, Sobre/Trajetória, Habilidades e links diretos de contato ficam mantidos no projeto. (Origem: [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] e [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]])

### PQ-02 — Estrutura de informações de cada projeto / estudo de caso
- **Status:** Resolvida ^pq-02
- **Tipo:** Requisito (Fase 1 / Fase 2)
- **Impactos:** [[01-requisitos]] (`RF-04`, `RF-05`, `RF-11`, `RB-04`, `RB-07`, `RB-09`, `RB-11`), especificação da Fase 2.
- **Pergunta:** Quais campos um projeto precisa ter no cadastro e na página de estudo de caso?
- **Decisão:** **Estrutura completa de estudo de caso**: título, resumo, área(s) [Full-Stack / Ciência de Dados / RPA], contexto/problema, solução, resultados/métricas, tags/stack, imagem de capa/galeria, links (GitHub/demo), flag de destaque na home e status (`rascunho`/`publicado`), complementada por `slug` único/estável e `alt text` obrigatório para imagens (`RB-07`, `RB-09`). (Origem: [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] e [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]])

### PQ-03 — Destino das mensagens do formulário de contato
- **Status:** Resolvida ^pq-03
- **Tipo:** Requisito (Fase 1 / Fase 2)
- **Impactos:** [[01-requisitos]] (`RF-08`, `RF-13`, `RB-01`, `RB-06`, `RNF-05`, `RNF-08`, `RNF-09`), arquitetura de envio/armazenamento na Fase 3.
- **Pergunta:** Quando um visitante enviar uma mensagem pelo formulário de contato, o proprietário deseja recebê-la no e-mail pessoal, visualizá-la em uma caixa de entrada no painel administrativo, ou ambos?
- **Decisão:** **Ambos** — enviar notificação ao e-mail pessoal do proprietário **e** persistir em uma caixa de entrada no painel administrativo (com visualizar, marcar lida/não lida e excluir para higiene/LGPD). (Origem: [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] e [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]])

### PQ-04 — Domínio próprio e provedor de DNS gratuito
- **Status:** Aberta (parcialmente resolvida na Fase 3; nome do domínio adiado para Fase 7) ^pq-04
- **Tipo:** Técnica (DNS definido na Fase 3; escolha/registro do domínio na Fase 7)
- **Impactos:** [[01-requisitos]] (`Restrições e premissas`, `RNF-05`, `RNF-06`), [[03-arquitetura]], configuração de DNS e HTTPS na Fase 7.
- **Pergunta:** Qual domínio próprio será registrado (ex.: `.com.br`, `.dev`, `.com`) e qual serviço de DNS gratuito (ex.: DNS do próprio registrador ou provedor gratuito permanente, evitando zonas pagas como US$ 0,50/mês) será utilizado?
- **Decisão:** **Provedor de DNS definido:** **Cloudflare DNS gratuito** (plano Free permanente, oferecendo CNAME flattening gratuito no domínio raiz `@` para Amazon CloudFront e integração nativa com Cloudflare R2 e Turnstile, sem Route 53 pago). **Pendente para a Fase 7:** escolha e registro do nome de domínio exato. (Origem: [[03-insumo-arquitetura#Fechamento das decisões de entrada da Fase 3 (PQ-04, PQ-05 e PQ-11)]])

### PQ-05 — Stack web e topologia para atender restrições de custo zero e hospedagem
- **Status:** Resolvida ^pq-05
- **Tipo:** Técnica (Fase 3)
- **Impactos:** [[01-requisitos]] (`RNF-01`, `RNF-02`, `RNF-05`, `RNF-06`, `RNF-07`, `RNF-08`), [[03-arquitetura]].
- **Pergunta:** Qual combinação de stack web, núcleo na camada Always Free da AWS e serviços auxiliares gratuitos permanentes (quando aplicável para DNS, mídia/PDF ou disparo de e-mail) entrega SEO dinâmico no HTML inicial, painel administrativo autenticado, persistência e formulário de contato mantendo custo operacional US$ 0,00/mês contínuo?
- **Decisão:** **Stack Web:** monolito modular com **Astro SSR** (`@astrojs/node` em `mode: "middleware"` envolto por bootstrap `node:http` `src/server/server.ts`, refinado na Fase 4 em [[04-design-modulos]]) + **React islands** + **TypeScript** + **Tailwind CSS** + **Zod**. **Topologia US$ 0,00/mês permanente:** núcleo AWS Always Free (CloudFront + CloudFront Function + ACM + AWS Lambda `arm64` Function URL via ZIP direto + AWS Lambda Web Adapter + DynamoDB Provisioned `20/20 RCU/WCU` com `GSI1` `INCLUDE` e TTL + 1 parâmetro SSM `SecureString` JSON via `GetParameter` + CloudWatch Logs 30d + AWS Budgets `US$ 0,01`) combinado aos serviços auxiliares gratuitos permanentes **Cloudflare DNS** (DNS-only), **Cloudflare R2** (3 buckets segregados), **Cloudflare Turnstile**, **Resend** e monitor externo gratuito (`RNF-07`). **Autenticação (1 usuário):** auth própria leve (`scrypt` + cookie `HttpOnly` em `Path=/admin` + sessão/lockout no DynamoDB TTL + recuperação via Resend). *(Origem: [[03-insumo-arquitetura#Fechamento das decisões de entrada da Fase 3 (PQ-04, PQ-05 e PQ-11)]], [[03-insumo-arquitetura#Detalhamentos arquiteturais derivados propostos para validação no Gate final]] e [[04-insumo-design#Detalhamentos técnicos de Design de Módulos derivados para validação no Gate final]])*

### PQ-06 — Sistema visual detalhado (Minimalista Técnico Dark + Light)
- **Status:** Resolvida ^pq-06
- **Tipo:** Design (Fase 4)
- **Impactos:** [[DESIGN]] (`doc/vault/design/DESIGN.md` via skill `ui-ux-pro-max`), [[04-design-modulos]], [[01-requisitos]] (`RNF-03`, `RNF-04`).
- **Pergunta:** Qual paleta exata (com contraste >= WCAG 2.1 AA em Dark e Light), tipografia, escala e padrão de componentes serão adotados?
- **Decisão:** **Minimalista Técnico (Dark + Light, estilo Vercel/Linear)** formalizado em [[DESIGN]] e validado nos 6 protótipos HTML do EngStudio: paleta simétrica em neutros zinco/grafite (`#FAFAFA`/`#FFFFFF` Light; `#09090B`/`#111113` Dark) + azul técnico (`#2563EB`/`#1D4ED8` Light; `#2563EB`/`#336BF0` sólido e `#60A5FA`/`#93C5FD` texto/foco Dark) + tokens semânticos (`success`/`warning`/`danger`/`danger-solid`) 100% comprovados `>= 4,5:1` / `>= 3,0:1` em WCAG 2.1 AA; tipografia self-hosted `Inter Variable` + `JetBrains Mono Variable` (`@fontsource-variable/*`); badges neutros uniformes nas 3 frentes; Hero tipográfica direta sem foto obrigatória; background técnico **Opção 1** (Grid Técnico Sutil `48x48px` com `radial-mask` + Glow Azul Discreto no topo + Faixas Alternadas na Home); navegação mobile limpa (hambúrguer apenas na Home `< 640px`, rolagem suave respeitando `prefers-reduced-motion` e sub-barra de abas no `/admin`); ícones Phosphor SVG sem emojis e realce Shiki via classes CSS sem estilos inline. *(Origem: [[04-insumo-design#Fechamento das preferências visuais (PQ-06)]])*

### PQ-07 — Clarificação da restrição de custo zero e fronteira da AWS
- **Status:** Resolvida ^pq-07
- **Tipo:** Restrição / Viabilidade de Custo (Fase 1)
- **Impactos:** [[01-requisitos]] (`RNF-06`, `RNF-08`, `Restrições e premissas`), [[00-perguntas-em-aberto#^pq-05|PQ-05]].
- **Pergunta:** Como conciliar a restrição de hospedagem na AWS com o objetivo de custo operacional US$ 0,00/mês permanente diante de recursos que não possuem camada gratuita permanente na AWS (mídia/PDF, DNS, disparo de e-mail e backup gerenciado)?
- **Decisão:** **Clarificação de restrição (sem escolher stack na Fase 1):** manter o teto de **US$ 0,00/mês permanente** sem cortar recursos essenciais do MVP, flexibilizando a restrição de fornecedor único para admitir núcleo na camada Always Free da AWS combinado a DNS do registrador e serviços auxiliares gratuitos permanentes fora da AWS quando necessário (detalhamento técnico adiado para `PQ-05` na Fase 3), somado a backup por exportação manual (`PQ-09`). (Origem: [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]])

### PQ-08 — Catálogo completo de projetos, destaques na home e filtro por área
- **Status:** Resolvida ^pq-08
- **Tipo:** Requisito (Fase 1 / Fase 2)
- **Impactos:** [[01-requisitos]] (`RF-04`, `RB-04`, `RB-07`, `RB-08`, `Escopo`), mapa de telas da Fase 2.
- **Pergunta:** Como organizar projetos publicados destacados vs não destacados e o filtro por área de atuação no MVP?
- **Decisão:** **Incluir página dedicada de catálogo completo de projetos ("Ver todos") + filtro por área (Todas, Full-Stack, Ciência de Dados, RPA) já no MVP**; a página principal exibe os projetos em destaque (com link para o catálogo completo). (Origem: [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]])

### PQ-09 — Modelo de backup (durabilidade) e canais diretos de contato (WhatsApp)
- **Status:** Resolvida ^pq-09
- **Tipo:** Requisito (Fase 1)
- **Impactos:** [[01-requisitos]] (`RF-07`, `RF-14`, `RNF-06`, `RNF-08`, `Escopo`).
- **Pergunta:** Qual modelo de backup atende `RNF-08` dentro da restrição de custo zero, e o link direto de WhatsApp entra em `RF-07` no MVP?
- **Decisão:** **Backup via exportação manual sob demanda no painel administrativo** (custo US$ 0,00) e **sem WhatsApp no MVP** (links diretos limitados a LinkedIn, GitHub e e-mail, além do formulário de contato). (Origem: [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]])

### PQ-10 — Parâmetros operacionais de mídia, conteúdo, segurança, tráfego e LGPD
- **Status:** Resolvida ^pq-10
- **Tipo:** Especificação (Fase 2)
- **Impactos:** [[01-requisitos]] (`RF-04`, `RF-08`, `RF-10`, `RF-11`, `RF-12`, `RF-13`, `RNF-01`, `RNF-02`, `RNF-05`, `RNF-06`, `RNF-09`, `RB-07`, `RB-08`, `RB-11`), [[02-especificacao]].
- **Pergunta:** Quais serão os parâmetros concretos para: (a) limites máximos de tamanho do PDF do CV e quantidade/tamanho de imagens por projeto; (b) nível de formatação de texto nos campos do estudo de caso; (c) quantidade máxima de destaques na home e ordenação padrão; (d) ordem de grandeza do tráfego mensal esperado de portfólio pessoal (`RNF-06`); (e) expiração de sessão, política de lockout e limitação de taxa do formulário (`RNF-05`); (f) prazo desejado de retenção de mensagens pessoais na caixa de entrada (`RNF-09`); (g) tempo máximo aceitável (SLA) de atualização do índice de URLs públicas após publicar/ocultar/excluir projetos (`RNF-02`)?
- **Decisão:**
  - **(a/b):** CV em PDF `<= 5 MB`; até 6 imagens por projeto (1 capa + até 5 na galeria, `<= 2 MB` cada, formatos comuns sem SVG); texto rico estruturado (títulos, listas, links e blocos de código).
  - **(c):** Até 3 projetos em destaque na página principal, ordenados do mais recente ao mais antigo (com campo opcional de mês/ano do projeto).
  - **(d/g):** Premissa de portfólio pessoal (até 10 mil visitas/mês, até 50 projetos, até 100 mensagens/mês) e atualização do site/índice SEO em até 5 minutos após publicar/ocultar/excluir.
  - **(e/f):** Retenção LGPD de até 12 meses (ou exclusão sob demanda pelo titular/proprietário); comportamento de segurança obrigatório na Fase 2 com valores de referência (`sessão 24h / 2h inativa`, `bloqueio 15 min após 5 falhas`, `formulário 5 envios/hora por origem`) ajustáveis na Fase 3 em [[00-perguntas-em-aberto#^pq-11|PQ-11]].
  - *(Origem: [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]])*

### PQ-11 — Calibração fina de segurança, rota administrativa, formatos de mídia, backup e mecanismo de retenção LGPD
- **Status:** Resolvida ^pq-11
- **Tipo:** Técnica (Fase 3)
- **Impactos:** [[02-especificacao]] (`RF-10`, `RF-11`, `RF-14`, `RNF-05`, `RNF-08`, `RNF-09`), [[03-arquitetura]], design de contratos da Fase 4.
- **Pergunta:** Diante da stack e dos serviços gratuitos escolhidos na Fase 3, quais serão as definições finais para: (a) tempos exatos de expiração de sessão, janela de bloqueio por força bruta e limitação de taxa do formulário/recuperação (partindo das referências 24h/2h, 5 falhas/15 min e 5 envios/h); (b) caminho/proteção da rota administrativa; (c) formato aberto concreto do arquivo de exportação manual de backup (`RF-14`); (d) lista fechada de formatos rasterizados aceitos para imagens de projeto além da proibição de SVG (`RF-11`, `EX-06`); (e) mecanismo operacional para garantir a retenção máxima de 12 meses na caixa de entrada (`RNF-09`: descarte automático/TTL ou sinalização de mensagens vencidas para expurgo)?
- **Decisão:**
  - **(a) Segurança:** sessão absoluta `24h` / inatividade `2h`; lockout de `15 min` após `5 falhas` consecutivas no login; formulário de contato limitado a `5 envios/hora` por origem; recuperação de acesso limitada a `3 solicitações/hora`.
  - **(b) Rota administrativa:** `/admin` com `noindex` (controles complementares como CSRF, `Cache-Control: no-store` e sub-rotas `/admin/api/*` detalhados e validados em [[03-arquitetura]]).
  - **(c) Backup manual (`RF-14`):** `JSON` versionado contendo 100% dos projetos (com manifesto de mídias) e mensagens.
  - **(d) Formatos de imagem (`RF-11`, `EX-06`):** `JPEG`, `PNG`, `WebP` e `AVIF` validados por **magic bytes reais** (SVG e demais formatos bloqueados).
  - **(e) Retenção LGPD de 12 meses (`RNF-09`):** **descarte automático nativo via DynamoDB TTL** (gratuito), preservando exclusão manual imediata no painel.
  - *(Origem: [[03-insumo-arquitetura#Fechamento das decisões de entrada da Fase 3 (PQ-04, PQ-05 e PQ-11)]])*
