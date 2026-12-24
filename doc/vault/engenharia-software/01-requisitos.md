---
fase: 1
titulo: Levantamento de Requisitos
data: 2026-12-24
status: validado
---

# Fase 1 — Levantamento de Requisitos

> **Status:** validado
> **Fase:** 1 de 8

## Kanban
| Card | Título | Status |
|------|--------|--------|

> Sem board no GitHub configurado.

## Objetivo
Entender o quê o portfólio precisa entregar, para quem e por quê; definir requisitos funcionais, não funcionais, regras de negócio e restrições/premissas, separando o essencial (MVP) do secundário, sem tomar decisões de tecnologia.

## Conteúdo

### Visão geral

**Objetivo do produto:**
Construir um portfólio pessoal de desenvolvedor em `pt-BR` com estética minimalista técnica (Dark + Light) para apresentar trajetória, competências e projetos nas frentes de **Full-Stack, Ciência de Dados e RPA**, atendendo a um público misto (recrutadores/empresas, potenciais clientes e comunidade dev). O site deve oferecer vitrine de destaques na página principal, catálogo completo filtrável por área, páginas individuais de estudo de caso completo, download de currículo em PDF, canais diretos e formulário de contato (com notificação por e-mail e caixa de entrada de backup), além de um painel administrativo próprio e autenticado para o proprietário gerenciar projetos, CV em PDF, mensagens recebidas e exportação de backup — operando sob domínio próprio, com SEO forte, acessibilidade WCAG AA (detalhada em WCAG 2.1 AA e privacidade/LGPD nos RNFs abaixo) e custo operacional recorrente zero.

**Stakeholders / Personas:**
| Persona | Papel | Necessidade principal | Status | Origem |
|---------|-------|-----------------------|--------|--------|
| Proprietário (Administrador) | Dono do portfólio | Publicar, editar, pré-visualizar, ocultar e remover projetos diretamente no site sem depender de alterações técnicas no projeto, gerenciar o CV em PDF, acompanhar/gerir mensagens e exportar backup | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| Recrutador / Empresa | Avaliador de contratação | Entender rapidamente posicionamento (Full-Stack, Ciência de Dados, RPA), trajetória, filtrar projetos por área, ler resultados e baixar o CV em PDF | Confirmado | [[01-insumo-entrevista#Público-alvo e objetivo]], [[01-insumo-entrevista#Posicionamento e seções]], [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| Potencial cliente | Contratante freelance/consultoria | Validar capacidade de entrega por meio de estudos de caso completos e entrar em contato facilmente por links diretos ou formulário | Confirmado | [[01-insumo-entrevista#Público-alvo e objetivo]], [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] |
| Comunidade dev | Visitante técnico | Explorar estudos de caso técnicos, soluções adotadas e perfis externos (GitHub, LinkedIn) | Confirmado | [[01-insumo-entrevista#Público-alvo e objetivo]], [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] |

### Requisitos Funcionais (RF)

| ID | Como (persona) | Quero (ação) | Para (benefício) | Prioridade | Status | Origem |
|----|----------------|--------------|------------------|------------|--------|--------|
| RF-01 | Visitante | visualizar uma seção de apresentação inicial (Hero) destacando o posicionamento do desenvolvedor em Full-Stack, Ciência de Dados e RPA | compreender imediatamente quem é o profissional e suas frentes de atuação | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Posicionamento e seções]] |
| RF-02 | Visitante | ler a seção Sobre / Trajetória | conhecer a experiência, formação e evolução profissional do desenvolvedor | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Posicionamento e seções]] |
| RF-03 | Visitante | consultar a seção de Habilidades / Competências | identificar rapidamente o domínio técnico nas três frentes de atuação | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Posicionamento e seções]] |
| RF-04 | Visitante | explorar projetos em destaque na página principal e acessar uma página dedicada de catálogo completo de projetos publicados com filtro por área (Todas, Full-Stack, Ciência de Dados, RPA) | encontrar rapidamente tanto os principais trabalhos quanto projetos específicos da área de interesse | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Posicionamento e seções]], [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| RF-05 | Visitante | abrir uma página individual de detalhes/estudo de caso completo de cada projeto publicado | analisar em profundidade o contexto/problema, solução, resultados/métricas, competências/tags, mídia e links do projeto | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] |
| RF-06 | Visitante | baixar o currículo (CV) em formato PDF | salvar ou compartilhar o perfil profissional do desenvolvedor | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Escopo adicional do MVP]] |
| RF-07 | Visitante | acessar links diretos de contato (LinkedIn, GitHub e e-mail) | escolher o canal direto mais conveniente para conexão | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| RF-08 | Visitante | enviar uma mensagem por meio de um formulário de contato no site, gerando notificação no e-mail pessoal do proprietário e registro na caixa de entrada administrativa | iniciar contato comercial ou de recrutamento diretamente pelo portfólio com garantia de entrega | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] |
| RF-09 | Visitante | alternar entre tema escuro (Dark) e tema claro (Light), partindo da preferência do sistema operacional com persistência da escolha manual | ler o conteúdo com maior conforto visual | Média (MVP) | Confirmado | [[01-insumo-entrevista#Direção visual]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RF-10 | Proprietário (Admin) | autenticar-se, encerrar sessão (logout) e recuperar acesso em uma área administrativa restrita | garantir que somente o dono do portfólio possa gerenciar dados, arquivos e mensagens | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RF-11 | Proprietário (Admin) | criar, editar, gerenciar mídia (capa/galeria com texto alternativo), pré-visualizar rascunhos, publicar, ocultar (`rascunho`), marcar como destaque na home e excluir projetos (com confirmação) pelo painel administrativo | manter o portfólio atualizado com autonomia diretamente no site | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RF-12 | Proprietário (Admin) | enviar, substituir e remover o arquivo de CV em PDF pelo painel administrativo | manter o currículo público sempre atualizado ou oculto quando desejado | Média (MVP) | Confirmado | [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RF-13 | Proprietário (Admin) | visualizar, marcar como lida/não lida e excluir mensagens recebidas pelo formulário de contato em uma caixa de entrada no painel administrativo | acompanhar contatos, manter histórico/backup e remover spam ou dados pessoais sob demanda | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RF-14 | Proprietário (Admin) | exportar sob demanda uma cópia de segurança (backup) dos dados estruturados de projetos (incluindo manifesto/referências das mídias) e mensagens pelo painel administrativo | preservar os dados contra perda acidental mantendo custo operacional zero | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |

### Requisitos Não Funcionais (RNF)

| ID | Categoria | Requisito | Critério (medida) | Prioridade | Status | Origem |
|----|-----------|-----------|-------------------|------------|--------|--------|
| RNF-01 | Desempenho | Carregamento rápido das páginas públicas | Core Web Vitals na faixa "Bom" em desktop e mobile (LCP <= 2,5 s, INP <= 200 ms, CLS <= 0,1) nas páginas públicas | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-02 | SEO | SEO forte e descoberta orgânica com conteúdo dinâmico | Metadados completos de busca e compartilhamento social (título, descrição, URL canônica, imagem de prévia e idioma `pt-BR`) entregues no carregamento inicial sem depender de execução de scripts no navegador; índice de URLs públicas atualizado automaticamente após publicar/ocultar/excluir projetos (SLA definido em [[00-perguntas-em-aberto#^pq-10|PQ-10]]); área administrativa bloqueada para indexação; resposta 404 real para URLs inexistentes, excluídas ou em rascunho | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Restrições e requisitos obrigatórios]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-03 | Acessibilidade | Conformidade com WCAG 2.1 nível AA nas páginas públicas e acessibilidade essencial no painel administrativo | Páginas públicas: 0 violações críticas/sérias em auditoria automatizada de WCAG 2.1 AA + validação manual integral de navegação por teclado e leitor de tela nas jornadas críticas, contraste >= 4,5:1 (texto normal) e >= 3:1 (texto grande/componentes) nos temas Dark e Light, respeito à preferência do sistema por movimento reduzido e texto alternativo obrigatório em imagens de conteúdo. Painel administrativo: navegação por teclado, rótulos explícitos, contraste >= 4,5:1 / >= 3:1 e feedback acessível de erros | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Restrições e requisitos obrigatórios]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-04 | Usabilidade | Experiência responsiva e estética Minimalista Técnica (Dark + Light) | Páginas públicas funcionais e legíveis de 360 px (mobile) a >= 1440 px (desktop) sem rolagem horizontal não intencional; painel administrativo utilizável a partir de 360 px sem rolagem horizontal bloqueante nas tarefas prioritárias de caixa de entrada e mudança rápida de status | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Direção visual]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-05 | Segurança | Proteção da área administrativa, dados, uploads e formulário de contato | 100% das operações administrativas de escrita, leitura de rascunhos, acesso à caixa de entrada e exportação de backup (`RF-14`) bloqueadas sem sessão autenticada válida (única escrita pública permitida é o envio do formulário de contato `RF-08`, sujeito a validação, limitação de taxa e proteção anti-spam compatível com WCAG 2.1 AA em `RNF-03`); proteção contra força bruta/lockout, expiração de sessão e fluxo seguro de recuperação de acesso (`RF-10`); tráfego 100% em HTTPS sob domínio próprio; validação de tipo real e limite de tamanho em uploads; sanitização/escapamento contra injeção de script (XSS) em mensagens e conteúdos (parâmetros numéricos fechados na Fase 2 em [[00-perguntas-em-aberto#^pq-10|PQ-10]]) | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-06 | Custo | Custo operacional recorrente zero sob volume de portfólio pessoal | Fatura mensal recorrente de hospedagem e serviços auxiliares = US$ 0,00/mês dentro do tráfego esperado de portfólio pessoal (ordem de grandeza fechada em [[00-perguntas-em-aberto#^pq-10|PQ-10]], excluindo renovação anual do domínio próprio), com alerta/teto de gastos configurado para evitar cobranças inesperadas por abuso | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Restrições e requisitos obrigatórios]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-07 | Disponibilidade | Acesso contínuo ao portfólio público | Disponibilidade mensal alvo >= 99,5% de respostas bem-sucedidas para leitura das páginas públicas (excluindo janelas programadas de manutenção) | Média (MVP) | Confirmado | [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-08 | Durabilidade | Persistência confiável e backup verificável | Projetos cadastrados, mídia, CV em PDF e mensagens permanecem íntegros entre atualizações da aplicação; exportação manual sob demanda (`RF-14`) gera cópia íntegra e legível de 100% dos dados de projetos (com manifesto/referências das mídias) e mensagens sem custo adicional, permitindo restauração junto aos originais locais de mídia e CV sob guarda do proprietário (observando governança LGPD de `RNF-09` nas cópias locais com mensagens pessoais) | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RNF-09 | Segurança | Privacidade e conformidade básica com LGPD | Formulário de contato exibe aviso de privacidade e finalidade da coleta de dados pessoais; coleta restrita aos dados necessários para retorno; ausência de rastreadores/cookies não essenciais no MVP; capacidade de exclusão definitiva de mensagens pessoais pelo painel administrativo (`RF-13`), com prazo de retenção definido em [[00-perguntas-em-aberto#^pq-10|PQ-10]] (notificações já entregues no e-mail pessoal exigem exclusão manual externa em caso de solicitação do titular) | Alta (MVP) | Confirmado | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |

### Regras de negócio (RB)

| ID | Regra | Status | Origem |
|----|-------|--------|--------|
| RB-01 | Apenas o proprietário autenticado pode acessar o painel administrativo, gerenciar projetos/CV/mensagens, exportar backup e pré-visualizar rascunhos; visitantes têm acesso somente leitura às páginas públicas, sendo o envio de mensagem pelo formulário de contato (`RF-08`) a única ação pública de escrita permitida. | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-02 | Cada projeto possui estado de visibilidade (`rascunho` ou `publicado`); somente projetos `publicados` aparecem nas listagens públicas e são indexáveis; URLs de rascunhos ou projetos excluídos retornam erro 404 para visitantes não autenticados. | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-03 | Estados vazios graciosos: (a) enquanto não houver projetos publicados, a vitrine exibe um estado vazio intencional e profissional; (b) enquanto não houver CV em PDF cadastrado, o botão de download de CV permanece oculto (sem link quebrado). | Confirmado | [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-04 | Todo projeto publicado deve estar vinculado a pelo menos uma das três frentes de atuação (Full-Stack, Ciência de Dados ou RPA). | Confirmado | [[01-insumo-entrevista#Posicionamento e seções]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-05 | Todo o conteúdo público do MVP é apresentado em português do Brasil (`pt-BR`). | Confirmado | [[01-insumo-entrevista#Idioma]] |
| RB-06 | No envio do formulário de contato, campos obrigatórios são validados com feedback claro ao visitante; a persistência da mensagem na caixa de entrada do painel administrativo é obrigatória para confirmar o recebimento, e eventual falha na notificação por e-mail não descarta a mensagem (ficando sinalizada no painel). | Confirmado | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-07 | O cadastro completo de projeto/estudo de caso contempla: título, identificador único de URL (`slug`), resumo, área(s) [Full-Stack / Ciência de Dados / RPA], contexto/problema, solução, resultados/métricas, tags/stack, imagem de capa e galeria com texto alternativo (`alt`) obrigatório por imagem, links (GitHub/demo), flag de destaque na home e status (`rascunho`/`publicado`). | Confirmado | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-08 | A página principal exibe os projetos marcados como destaque na home (usando os projetos publicados mais recentes como fallback caso nenhum esteja destacado) e oferece navegação direta para a página de catálogo completo, onde todos os projetos publicados são listados e filtráveis por área. | Confirmado | [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-09 | O `slug` de cada projeto é único e permanece estável após a publicação (alterar o título posteriormente não quebra URLs já compartilhadas, salvo edição explícita pelo proprietário). | Confirmado | [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-10 | A exclusão definitiva de um projeto exige confirmação explícita do proprietário e remove também as mídias associadas para evitar arquivos órfãos (diferenciando-se de ocultar como `rascunho`). | Confirmado | [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-11 | Validação por estado do projeto: salvar como `rascunho` exige apenas preenchimento mínimo (título); publicar exige os campos essenciais do estudo de caso preenchidos, mantendo links externos (GitHub/demo) e galeria opcionais para suportar projetos privados ou sob NDA. | Confirmado | [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |
| RB-12 | Na primeira visita, o tema (Dark ou Light) acompanha a preferência do sistema do visitante, e qualquer troca manual é persistida para visitas futuras. | Confirmado | [[01-insumo-entrevista#Direção visual]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]] |

### Restrições e premissas

| Restrição/Premissa | Tipo | Status | Origem | Impacto |
|--------------------|------|--------|--------|---------|
| Núcleo hospedado na camada Always Free da AWS, flexibilizando a restrição de fornecedor único para admitir DNS no registrador e serviços auxiliares gratuitos permanentes fora da AWS quando necessário | Restrição | Confirmado | [[01-insumo-entrevista#Restrições e requisitos obrigatórios]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] | Garante viabilidade de custo US$ 0,00/mês permanente para mídia, DNS, e-mail e hospedagem sem depender de camadas temporárias de 12 meses; orienta a Fase 3 (`PQ-05`) |
| Publicação em domínio próprio (taxa anual de registro aceita pelo proprietário) | Restrição | Confirmado | [[01-insumo-entrevista#Restrições e requisitos obrigatórios]] | Requer DNS customizado (preferencialmente gratuito no registrador) e certificado HTTPS válido nas Fases 3 e 7 |
| Ainda não há projetos prontos no início do desenvolvimento | Premissa | Confirmado | [[01-insumo-entrevista#Projetos e administração]] | Exige entrega funcional com estado vazio elegante na vitrine e fluxo completo no painel administrativo pronto para publicação autônoma |
| Idioma único `pt-BR` no MVP | Premissa | Confirmado | [[01-insumo-entrevista#Idioma]] | Simplifica redação, SEO e cadastro na v1; internacionalização fica para v2+ |
| Uso administrativo restrito a 1 único usuário (o proprietário) | Premissa | Confirmado | [[01-insumo-entrevista#Projetos e administração]] | Dispensa cadastro público de contas, múltiplos papéis ou gestão de permissões complexas |

### Escopo

**Dentro do MVP** *(Origens: [[01-insumo-entrevista#Posicionamento e seções]], [[01-insumo-entrevista#Idioma]], [[01-insumo-entrevista#Projetos e administração]], [[01-insumo-entrevista#Escopo adicional do MVP]], [[01-insumo-entrevista#Direção visual]], [[01-insumo-entrevista#Restrições e requisitos obrigatórios]], [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]], [[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]])*
- Páginas e seções públicas em `pt-BR`: Hero/Apresentação, Sobre/Trajetória, Habilidades/Competências (Full-Stack, Ciência de Dados, RPA), Vitrine de Projetos em Destaque e Contato (textos de Hero/Sobre/Habilidades e links diretos mantidos no projeto no MVP) — *Confirmado*.
- Página dedicada de catálogo completo de projetos publicados com filtro por área (Todas, Full-Stack, Ciência de Dados, RPA) — *Confirmado*.
- Página individual de estudo de caso completo para cada projeto publicado — *Confirmado*.
- Painel administrativo próprio e autenticado (acessibilidade essencial, utilizável em mobile, logout e recuperação de acesso) exclusivo do proprietário para (*Confirmado*):
  - criar, editar, gerenciar capa/galeria (com `alt text` obrigatório), pré-visualizar rascunhos, publicar, ocultar (`rascunho`), destacar na home, manter `slug` estável e excluir projetos (com confirmação);
  - enviar, substituir e remover o CV em PDF;
  - visualizar, marcar como lida/não lida e excluir mensagens da caixa de entrada;
  - exportar manualmente cópia de segurança (backup) de projetos/manifesto de mídia e mensagens.
- Download do currículo (CV) em PDF (ocultação automática quando não houver arquivo cadastrado) — *Confirmado*.
- Links diretos de contato (LinkedIn, GitHub e e-mail) e formulário de contato funcional com notificação por e-mail, registro obrigatório na caixa de entrada (resiliência em falha de e-mail) e aviso de privacidade LGPD — *Confirmado*.
- Direção visual Minimalista Técnica com alternância Dark + Light (detecção inicial do sistema + persistência da escolha) — *Confirmado*.
- SEO forte (metadados no carregamento inicial, 404 real e admin não indexável), responsividade e acessibilidade WCAG 2.1 AA nas páginas públicas (incluindo respeito à preferência por movimento reduzido) — *Confirmado*.
- Operação com custo operacional recorrente zero, conforme as restrições registradas — *Confirmado*.

**Fora do MVP (adiado para v2+)**
- Versão bilíngue / internacionalização (`en` / i18n) — *Confirmado* ([[01-insumo-entrevista#Idioma]]).
- Edição pelo painel administrativo dos textos estáticos de Hero, Sobre/Trajetória e Habilidades — *Confirmado* ([[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]]).
- Link direto de WhatsApp — *Confirmado* ([[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]]).
- Backup automático agendado — *Confirmado* ([[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]]).
- Edição pelo painel administrativo dos links diretos de contato — *Confirmado* ([[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]]).
- Blog ou publicação de artigos longos — *Confirmado* ([[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]]).
- Comentários públicos, curtidas ou contas para visitantes — *Confirmado* ([[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]]).
- Gestão multiusuário no painel administrativo — *Confirmado* ([[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]]).
- Painel interno de analytics customizado — *Confirmado* ([[01-insumo-entrevista#Itens derivados propostos para validação no Gate final]]).

## Decisões e racional

| Decisão | Descartou | Motivo | Origem |
|---------|-----------|--------|--------|
| Painel administrativo próprio integrado ao site no MVP | Serviço externo gratuito de gestão de conteúdo; manutenção de projetos apenas em arquivos na v1 | Proprietário deseja autonomia para gerenciar projetos diretamente no próprio site desde o lançamento | [[01-insumo-entrevista#Projetos e administração]] |
| Painel administrativo gerencia projetos, CV em PDF, caixa de entrada e exportação manual de backup | Painel apenas para projetos; edição também dos textos de Sobre/Trajetória e Habilidades pelo painel; backup automático agendado | Equilibra autonomia nos itens que mudam com frequência, privacidade e custo zero sem inflar o MVP | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| Painel administrativo com acessibilidade essencial, uso em mobile (foco em caixa de entrada), marcar lida/excluir mensagens e preview de rascunho | Painel otimizado para desktop (mobile só leitura da caixa de entrada) sem preview de rascunho no MVP; painel 100% WCAG 2.1 AA completo e 100% responsivo em mobile em todas as telas no MVP | Garante operação prática pelo celular e revisão segura antes de publicar sem superdimensionar o esforço do MVP | [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| Catálogo dedicado de projetos com filtro por área (Full-Stack, Ciência de Dados, RPA) além dos destaques na home | Todos os projetos apenas na home; vitrine simples na home sem filtro | Evita projetos publicados órfãos (SEO/UX) e permite a recrutadores e clientes filtrar direto pela frente de interesse | [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| Cadastro completo de estudo de caso por projeto | Modelo enxuto apenas com descrição simples | Valoriza entregas nas frentes Full-Stack, Ciência de Dados e RPA destacando problema, solução, resultados/métricas e mídia | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] |
| Mensagens de contato entregues por e-mail e persistidas na caixa de entrada do painel | Apenas e-mail pessoal; apenas caixa de entrada no painel | Une notificação imediata com histórico/backup e gestão de privacidade contra perda de contatos | [[01-insumo-entrevista#Rodada 1 — Fechamento de PQ-01 a PQ-03]] |
| Manter política de custo operacional recorrente zero sem cortar funcionalidades do MVP (flexibilizando restrição de fornecedor único em `PQ-07`) | Aceitar custos após 12 meses; aceitar microcusto mensal residual (`<= US$ 1–2/mês`); operação estrita de camada única gratuita simplificando recursos | Preserva a meta de custo operacional US$ 0,00 permanente sem sacrificar mídia, domínio, e-mail ou backup na Fase 3 | [[01-insumo-entrevista#Restrições e requisitos obrigatórios]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |
| Direção visual Minimalista Técnica (Dark + Light) | Bento Grid Modular; Dark Technical / Data & Systems — tema escuro como padrão; Editorial Clean (Light) | Equilibra clareza, foco em projetos/métricas e credibilidade para público misto (recrutadores, clientes e comunidade dev) | [[01-insumo-entrevista#Direção visual]] |
| Idioma único `pt-BR` e canais diretos sem WhatsApp no MVP | Versão bilíngue (`pt-BR` + `en`) ou apenas `en`; inclusão de WhatsApp nos links diretos | Mantém escopo enxuto e focado nos canais profissionais principais na v1 | [[01-insumo-entrevista#Idioma]], [[01-insumo-entrevista#Rodada 2 — Decisões pós-auditoria (PQ-07 a PQ-09 e escopo do painel)]] |

## Perguntas em aberto

Índice central em [[00-perguntas-em-aberto]].
- **Resolvidas na Fase 1:** [[00-perguntas-em-aberto#^pq-01|PQ-01]], [[00-perguntas-em-aberto#^pq-02|PQ-02]], [[00-perguntas-em-aberto#^pq-03|PQ-03]], [[00-perguntas-em-aberto#^pq-07|PQ-07]], [[00-perguntas-em-aberto#^pq-08|PQ-08]], [[00-perguntas-em-aberto#^pq-09|PQ-09]].
- **Especificação (adiada para início da Fase 2):** [[00-perguntas-em-aberto#^pq-10|PQ-10]].
- **Técnicas / Design (adiadas para Fases 3, 4 e 7):** [[00-perguntas-em-aberto#^pq-04|PQ-04]], [[00-perguntas-em-aberto#^pq-05|PQ-05]], [[00-perguntas-em-aberto#^pq-06|PQ-06]].

## Definição de pronto (fase concluída)
- [x] RF e RNF listados e priorizados (MVP definido)
- [x] regras de negócio registradas
- [x] restrições/premissas registradas
- [x] escopo (dentro/fora) definido
- [x] perguntas de requisito respondidas; técnicas/especificação adiadas para fases seguintes
- [x] nenhuma decisão de tecnologia no documento
- [x] todo item com Origem rastreável (rigor — auditado em 3 rodadas adversariais)
- [x] nenhum item sem suporte na auditoria (rigor — auditado em 3 rodadas adversariais)
- [x] usuário validou item a item (rigor — gate humano final aprovado em 2026-12-24)

## Próximos passos
Avançar para a **Fase 2 — Especificação** (`doc/vault/engenharia-software/02-especificacao.md`), abrindo com os parâmetros operacionais de `PQ-10`, detalhando mapa de telas, fluxos de UX (visitante e painel administrativo), wireframes textuais, contratos funcionais de validação e critérios de aceite testáveis (incluindo acessibilidade WCAG 2.1 AA, SEO e cenários de abuso/segurança).

## Navegação
← Anterior: [[estado-atual]] · → Próxima: [[02-especificacao]]
