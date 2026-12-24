---
tipo: insumo
fase: 1
titulo: Insumo — Entrevista de Requisitos (Fase 1)
data: 2026-12-24
---

# Insumo — Entrevista de Requisitos (Fase 1)

> Registro literal das perguntas, alternativas apresentadas e respostas
> fornecidas pelo proprietário do projeto na sessão de levantamento inicial
> (2026-12-24). Serve como fonte rastreável (`Origem`) para os itens de
> [[01-requisitos]].

## Público-alvo e objetivo

- **Pergunta:** Quem você quer atingir primeiro? (recrutadores/empresas para vaga CLT/PJ, clientes freelance, comunidade dev, ou um mix?)
- **Resposta literal:** "vai ser um mix"

## Posicionamento e seções

- **Pergunta:** Como você quer se apresentar?
- **Resposta literal:** "Full-Stack / Cientista de Dados / RPA"
- **Pergunta:** O conjunto base de seções do MVP (*Hero/Apresentação, Sobre/Trajetória, Projetos em Destaque, Habilidades/Stack, Contato*) faz sentido?
- **Resposta literal:** "pode ser o Essencial"

## Idioma

- **Pergunta:** Idioma(s) no MVP? (apenas `pt-BR`, apenas `en`, ou bilíngue `pt-BR` + `en`?)
- **Resposta literal:** "pt-BR"

## Projetos e administração

- **Pergunta inicial:** Quantos projetos pretende exibir na v1 e como serão exibidos?
- **Resposta literal:** "ainda não tenho um pronto, mas a ideia é que eu seja capaz de adicionar os projetos direto no site"
- **Alternativas apresentadas para o cadastro direto no site:**
  1. Painel Admin próprio no site (rota autenticada só para o dono criar, editar, ocultar e remover projetos) *(escolhida)*
  2. Serviço/ferramenta externa gratuita de gestão de conteúdo *(descartada)*
  3. Deixar cadastro via web para v2 e manter projetos versionados em arquivos no MVP *(descartada)*
- **Resposta literal (escolha):** "Painel Admin próprio no site (rota /admin autenticada só para você criar, editar, ocultar e remover projetos)"

## Escopo adicional do MVP

- **Opções selecionadas (múltipla escolha — incluídas no MVP além das seções base):**
  - "Links diretos de contato (LinkedIn, GitHub, E-mail)"
  - "Formulário de contato no site (visitante envia mensagem direto pelo portfólio)"
  - "Botão de download do CV em PDF (atualizável)"
  - "Página individual de detalhes/estudo de caso para cada projeto (além do card na home)"

## Direção visual

- **Pergunta inicial:** Tem alguma preferência visual inicial?
- **Resposta inicial:** "ainda não tenho uma ideia, se tu quiser me passar algumas eu agradeço"
- **Alternativas apresentadas:**
  1. Minimalista Técnico (Dark + Light) — visual limpo estilo Linear/Vercel, foco em clareza, projetos e métricas de impacto *(escolhida)*
  2. Bento Grid Modular — blocos visuais destacando as 3 frentes *(descartada)*
  3. Dark Technical / Data & Systems — tema escuro como padrão *(descartada)*
  4. Editorial Clean (Light) — fundo claro predominante *(descartada)*
- **Resposta literal (escolha):** "Minimalista Técnico (Dark + Light) — visual limpo estilo Linear/Vercel, foco em clareza, projetos e métricas de impacto"

## Restrições e requisitos obrigatórios

- **Resposta literal:** "teria que ter dominio proprio (dar mais profissionalismo eu acho), custo zero de hospedagem (eu vou usar o free tier da aws), requisitos obrigatorios que tu mencionou" *(SEO forte, acessibilidade WCAG AA, atualização fácil de projetos)*.
- **Alternativas apresentadas sobre a política de custo na AWS:**
  1. Priorizar camada Always Free da AWS (hospedagem $0 permanente, pagando só o registro anual do domínio) *(escolhida)*
  2. Aceitar recursos do Free Tier de 12 meses agora e revisar custos quando completar 1 ano *(descartada)*
- **Resposta literal (escolha):** "Priorizar camada Always Free da AWS (hospedagem $0 permanente, pagando só o registro anual do domínio)"

## Rodada 1 — Fechamento de PQ-01 a PQ-03

- **PQ-01 (Escopo do painel administrativo no MVP):**
  - *Alternativas descartadas:* apenas projetos no painel (CV via repositório); edição também dos textos de Sobre/Trajetória e Habilidades pelo painel.
  - *Resposta literal (escolha):* "Projetos + upload do CV em PDF (textos de Hero/Sobre/Habilidades ficam no código no MVP)"
- **PQ-02 (Estrutura de projeto / estudo de caso):**
  - *Alternativa descartada:* modelo enxuto com descrição simples.
  - *Resposta literal (escolha):* "Completo para estudo de caso: título, resumo, área(s), contexto/problema, solução, resultados/métricas, tags/stack, imagem de capa/galeria, links (GitHub/demo), destaque na home e status (rascunho/publicado)"
- **PQ-03 (Destino das mensagens do formulário de contato):**
  - *Alternativas descartadas:* apenas e-mail pessoal; apenas caixa de entrada no painel administrativo.
  - *Resposta literal (escolha):* "Receber no e-mail pessoal E salvar na caixa de entrada do /admin (backup contra perda)"

## Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)

- **PQ-07 (Fronteira de custo zero na AWS para mídia, DNS, e-mail e backup):**
  - *Alternativas descartadas:* 100% AWS aceitando microcusto residual pós-12 meses (teto <= US$ 1–2/mês com alerta de gastos); 100% AWS US$ 0,00 estrito simplificando recursos (ex.: mídia externa/estática e backup manual).
  - *Resposta literal (escolha):* "Híbrido US$ 0,00 permanente — core na AWS Always Free + DNS no registrador e serviços auxiliares gratuitos permanentes fora da AWS quando necessário (mídia/e-mail)"
- **PQ-08 (Projetos destacados vs não destacados e filtro por área no MVP):**
  - *Alternativas descartadas:* sem página dedicada (todos na home); vitrine simples na home sem filtro.
  - *Resposta literal (escolha):* "Incluir página dedicada /projetos ('Ver todos') + filtro por área (Full-Stack, Ciência de Dados, RPA) já no MVP; home mostra destaques"
- **Escopo do painel administrativo (acessibilidade, mobile, caixa de entrada e preview):**
  - *Alternativas descartadas:* otimizado para desktop (mobile só leitura da caixa de entrada) sem preview de rascunho no MVP; 100% WCAG 2.1 AA completo + 100% responsivo em mobile em todas as telas no MVP.
  - *Resposta literal (escolha):* "Admin com acessibilidade essencial (teclado/labels/contraste) + utilizável em mobile (especialmente caixa de entrada), com marcar lida/excluir mensagens e preview de rascunho"
- **PQ-09 (Modelo de backup no MVP) e WhatsApp em RF-07:**
  - *Alternativas descartadas:* incluir link direto de WhatsApp no MVP; exigir backup automático agendado.
  - *Resposta literal (escolha):* "Backup via exportação manual no admin (custo $0) + sem WhatsApp no MVP (apenas LinkedIn, GitHub, e-mail e formulário)"

## Itens derivados propostos para validação no Gate final

Itens técnicos e de negócio propostos após as auditorias dos subagentes e **aprovados integralmente no Gate humano final em 2026-12-24** (*"Aprovo todos os itens do readback final — pode marcar tudo como Confirmado e a Fase 1 como validada"*):
- **Acesso administrativo e gestão (`RF-10`, `RF-11`, `RF-12`, `RF-13`, `RF-14`):** encerramento de sessão (logout) e recuperação de acesso no painel administrativo (`RF-10`); texto alternativo (`alt`) obrigatório em mídia e confirmação explícita na exclusão de projetos (`RF-11`); remoção opcional do CV em PDF (`RF-12`); alternar estado lida/não lida e exclusão para higiene/LGPD na caixa de entrada (`RF-13`); exportação manual sob demanda cobrindo 100% dos dados estruturados de projetos (incluindo manifesto/referências das mídias) e mensagens, assumindo que os arquivos originais de mídia e CV permanecem sob guarda local do proprietário (`RF-14`, `RNF-08`).
- **Metas mensuráveis de qualidade (`RNF-01`, `RNF-04`, `RNF-06`, `RNF-07`, `RNF-08`):** desempenho (`RNF-01`: Core Web Vitals em faixa "Bom" — LCP <= 2,5 s, INP <= 200 ms, CLS <= 0,1 em desktop e mobile); responsividade (`RNF-04`: páginas públicas 360 px a >= 1440 px sem rolagem horizontal não intencional; painel administrativo utilizável a partir de 360 px nas tarefas prioritárias de caixa de entrada e troca de status); custo (`RNF-06`: volume esperado de portfólio pessoal + alerta/teto de gastos); disponibilidade (`RNF-07`: >= 99,5% mensal de respostas bem-sucedidas nas páginas públicas, excluindo manutenções programadas); durabilidade (`RNF-08`: integridade entre atualizações da aplicação + exportação íntegra e legível de 100% dos projetos/manifesto de mídia e mensagens, com restauração a partir da exportação + originais locais de mídia/CV sob guarda do proprietário, observando governança LGPD para cópias locais que contenham mensagens pessoais).
- **SEO dinâmico (`RNF-02`):** metadados completos de busca e compartilhamento social (título, descrição, URL canônica, imagem de prévia e idioma `pt-BR`) no carregamento inicial sem depender de scripts no navegador, atualização automática do índice de páginas públicas após publicar/ocultar/excluir (com SLA definido na Fase 2), bloqueio de indexação da área administrativa e resposta 404 real para URLs inexistentes, excluídas ou em rascunho.
- **Acessibilidade detalhada (`RNF-03`):** WCAG 2.1 AA nas páginas públicas com 0 violações críticas/sérias em auditoria automatizada + validação manual de teclado e leitor de tela nas jornadas críticas, contraste >= 4,5:1 (texto normal) e >= 3:1 (texto grande/componentes) nos temas Dark e Light, respeito à preferência do sistema por movimento reduzido, e texto alternativo (`alt`) obrigatório em imagens de conteúdo; no painel administrativo, inclusão de feedback acessível de erros além de teclado, rótulos explícitos e contraste >= 4,5:1 / >= 3:1.
- **Segurança e LGPD (`RNF-05`, `RNF-09`, `RB-01`):** bloqueio autenticado de 100% das operações administrativas de escrita, leitura de rascunhos, acesso à caixa de entrada e exportação de backup (`RF-14`), restringindo visitantes a leitura pública e ressalvando o envio público do formulário de contato (`RF-08`) como única escrita pública permitida (sujeita a validação, limitação de taxa e proteção anti-spam compatível com WCAG 2.1 AA); proteção do fluxo de recuperação de acesso (`RF-10`); proteção contra força bruta/lockout e expiração de sessão; HTTPS obrigatório sob domínio próprio; validação de tipo real e limite de tamanho em uploads; sanitização/escapamento anti-XSS em mensagens e conteúdos (parâmetros numéricos de segurança e prazo de retenção LGPD fechados na Fase 2 em `PQ-10`); aviso de privacidade/finalidade no formulário, coleta mínima, ausência de rastreadores/cookies não essenciais no MVP e ciência de que notificações já entregues no e-mail pessoal exigem exclusão manual externa em caso de solicitação do titular.
- **Regras de negócio derivadas (`RB-02` a `RB-04`, `RB-06` a `RB-12`, `RF-09`):** erro 404 para rascunhos/excluídos (`RB-02`); estado vazio intencional sem projetos publicados e ocultação do botão de download quando não houver CV cadastrado (`RB-03`); vínculo obrigatório de todo projeto publicado a pelo menos 1 das 3 frentes (`RB-04`); validação de campos obrigatórios com feedback claro ao visitante e resiliência em falha parcial de e-mail com persistência obrigatória na caixa de entrada e sinalização da falha (`RB-06`); `alt text` obrigatório e `slug` único/estável em projetos (`RB-07`, `RB-09`); fallback de projetos mais recentes na home quando nenhum estiver marcado como destaque (`RB-08`); exclusão definitiva exigindo confirmação explícita e limpeza de mídias órfãs (`RB-10`); rascunho exigindo preenchimento mínimo (título) e publicação exigindo campos essenciais mantendo GitHub/demo/galeria opcionais para projetos privados ou sob NDA (`RB-11`); tema inicial acompanhando preferência do sistema (`prefers-color-scheme`) com persistência da escolha manual (`RF-09`, `RB-12`).
- **Itens adicionais em Fora do MVP (v2+):** edição pelo painel administrativo dos links diretos de contato, blog/artigos longos, comentários/curtidas/contas para visitantes, gestão multiusuário e painel interno de analytics customizado.
