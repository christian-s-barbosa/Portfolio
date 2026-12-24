---
fase: 2
titulo: Especificação
data: 2026-12-24
status: validado
---

# Fase 2 — Especificação

> **Status:** validado
> **Fase:** 2 de 8

## Kanban
| Card | Título | Status |
|------|--------|--------|

> Sem board no GitHub configurado.

## Objetivo
Transformar cada requisito funcional (`RF-01` a `RF-14`) da Fase 1 em funcionalidades concretas com critérios de aceite verificáveis em Dado/Quando/Então, traduzir cada requisito não funcional (`RNF-01` a `RNF-09`) em medida concreta (limiar + método de aferição), especificar fluxos de usuário (UX), mapa de páginas/SEO, wireframes textuais de baixa fidelidade e cenários de exceção, erro e abuso — mantendo total neutralidade tecnológica.

## Conteúdo

### Funcionalidades (derivadas dos RF)

| RF | Funcionalidade | Status | Origem |
|----|----------------|--------|--------|
| RF-01 | Apresentação inicial (Hero) destacando nome/posicionamento do desenvolvedor nas três frentes (Full-Stack, Ciência de Dados e RPA) com chamadas principais de navegação (projetos, contato e CV quando disponível) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-02 | Seção Sobre / Trajetória apresentando experiência, formação e evolução profissional do desenvolvedor | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]] |
| RF-03 | Seção Habilidades / Competências organizada de forma clara pelas três frentes de atuação (Full-Stack, Ciência de Dados e RPA) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Escopo]] |
| RF-04 | Vitrine na página principal (de 1 a 3 projetos em destaque, ordenados do mais recente ao mais antigo, com fallback para até 3 mais recentes apenas quando nenhum estiver destacado) + página dedicada de catálogo completo de projetos publicados com filtro por área (Todas, Full-Stack, Ciência de Dados, RPA) refletido na URL | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-05 | Página individual de estudo de caso completo por projeto publicado (trilha de navegação, metadados, área, mês/ano opcional, contexto/problema, solução, resultados/métricas em texto rico estruturado, competências/tags, capa + galeria opcional com visualização ampliada acessível, links opcionais e chamada final de contato) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-06 | Download do currículo (CV) em PDF (disponível na Hero e na seção Sobre / Trajetória) com rótulo informativo indicando formato e tamanho do arquivo, ocultado automaticamente quando nenhum arquivo estiver cadastrado | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-07 | Canais diretos de contato (LinkedIn, GitHub e e-mail) com ação complementar de copiar o endereço de e-mail em 1 clique e feedback acessível | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-08 | Formulário público de contato (nome, e-mail, mensagem) com aviso de privacidade LGPD (retenção de até 12 meses ou exclusão sob demanda), validação acessível, prevenção de duplo envio, persistência obrigatória na caixa de entrada administrativa e notificação por e-mail ao proprietário | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-09 | Alternância de tema Dark + Light respeitando a preferência inicial do sistema operacional e persistindo a escolha manual do visitante | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Regras de negócio (RB)]] |
| RF-10 | Autenticação exclusiva do proprietário no painel administrativo com encerramento de sessão (logout), expiração de sessão, proteção contra força bruta e fluxo de recuperação de acesso | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]] |
| RF-11 | Gestão completa de projetos no painel administrativo (criar, editar, salvar rascunho mínimo por título, pré-visualizar rascunho autenticado, publicar com validação de campos essenciais, ocultar, destacar na home, definir mês/ano opcional, enviar/substituir/remover capa e até 5 imagens de galeria <= 2 MB cada sem SVG com `alt text` obrigatório, manter `slug` único/estável, avisar sobre alterações não salvas e excluir definitivamente com confirmação e limpeza de mídias) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-12 | Gestão do CV em PDF no painel administrativo (envio/substituição com limite <= 5 MB e validação de tipo real PDF, visualização da data da última atualização e remoção opcional com confirmação) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-13 | Caixa de entrada de mensagens no painel administrativo (listagem cronológica mais recente primeiro, estado lida/não lida, sinalização de eventual falha na notificação por e-mail e exclusão definitiva com confirmação para higiene/LGPD) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RF-14 | Exportação manual sob demanda de backup em arquivo estruturado e legível contendo 100% dos dados de projetos (com manifesto/referências das mídias) e mensagens (válido inclusive com 0 registros), com lembrete discreto de governança LGPD | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |

### Critérios de aceite por RF

> **Status:** `Confirmado` (todos os cenários abaixo foram validados item a item no Gate humano final da Fase 2 em 2026-12-24).
> **Origem:** [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]].

```
RF-01 (Hero / Apresentação inicial):
  Dado que um visitante acessa a página principal do portfólio em pt-BR
  Quando o carregamento inicial é concluído em qualquer viewport entre 360 px e >= 1440 px
  Então a seção Hero exibe de forma legível o nome, o posicionamento nas três frentes (Full-Stack, Ciência de Dados e RPA) e chamadas claras para explorar projetos, entrar em contato e baixar o CV (quando disponível), sem rolagem horizontal indevida.

RF-02 (Sobre / Trajetória):
  Dado que um visitante navega pela página principal
  Quando acessa a seção Sobre / Trajetória (por rolagem ou menu de navegação)
  Então visualiza a experiência, formação e evolução profissional do desenvolvedor em pt-BR com hierarquia de títulos clara e leitura acessível.

RF-03 (Habilidades / Competências):
  Dado que um visitante acessa a seção de Habilidades / Competências na página principal
  Quando visualiza os grupos de competências
  Então as habilidades aparecem organizadas por área de atuação (Full-Stack, Ciência de Dados e RPA), permitindo escaneamento rápido tanto em desktop quanto em mobile.

RF-04 (Vitrine de Destaques na Home + Catálogo Completo com Filtro por Área):
  Cenário 4.1 — Home com projetos destacados (1 a 3 ou mais):
    Dado que existem projetos publicados e ao menos 1 projeto está marcado como destaque na home
    Quando um visitante acessa a página principal
    Então a seção de Projetos exibe os projetos marcados como destaque até o limite máximo de 3 cards (se houver 1 ou 2 destacados, exibe apenas esses sem completar com não destacados), ordenados do mais recente ao mais antigo (priorizando mês/ano do projeto quando informado e data de publicação como critério secundário), cada card exibindo imagem de capa, título, resumo, área(s), tags principais e link para o estudo de caso, além de chamada explícita para "Ver todos os projetos".

  Cenário 4.2 — Fallback sem destaques marcados:
    Dado que existem projetos publicados, mas nenhum está marcado como destaque na home
    Quando um visitante acessa a página principal
    Então a seção de Projetos exibe automaticamente até os 3 projetos publicados mais recentes (seguindo a mesma ordenação do Cenário 4.1: mês/ano do projeto como critério prioritário e data de publicação como critério secundário) e mantém o link para "Ver todos os projetos".

  Cenário 4.3 — Estado vazio (0 projetos publicados):
    Dado que não existe nenhum projeto com status "publicado" (cenário inicial ou todos em rascunho)
    Quando um visitante acessa a página principal ou o catálogo de projetos
    Então a seção exibe um estado vazio intencional e profissional informando que novos estudos de caso estão em preparação, sem erro visual nem quebra de layout.

  Cenário 4.4 — Catálogo completo, filtro válido por área e URL compartilhável:
    Dado que existem projetos publicados e um visitante acessa a página dedicada de catálogo completo de projetos
    Quando seleciona um filtro de área válido (Todas, Full-Stack, Ciência de Dados ou RPA) ou abre diretamente uma URL compartilhada com parâmetro de área válido
    Então apenas os projetos publicados vinculados à área escolhida são exibidos na mesma ordenação do Cenário 4.1 (mês/ano prioritário, data de publicação secundário) e o filtro ativo fica refletido na URL para compartilhamento direto.

  Cenário 4.5 — Parâmetro de área inválido na URL:
    Dado que um visitante acessa a URL do catálogo de projetos contendo um valor de parâmetro de área inválido
    Quando a página é carregada
    Então o sistema aplica com segurança o filtro "Todas" sem exibir erro nem quebrar o layout.

  Cenário 4.6 — Área filtrada sem projetos publicados:
    Dado que existem projetos publicados em outras frentes, mas nenhum vinculado à área escolhida
    Quando o visitante filtra por essa área no catálogo de projetos
    Então um estado vazio claro informa que ainda não há projetos publicados nessa frente e oferece ação direta para limpar o filtro e ver todas as áreas.

RF-05 (Página Individual de Estudo de Caso):
  Cenário 5.1 — Projeto publicado completo:
    Dado que existe um projeto com status "publicado" e slug válido
    Quando um visitante abre a URL do estudo de caso desse projeto
    Então visualiza trilha de navegação (Início > Projetos > Título), título, resumo, área(s), mês/ano (quando informado), tags/competências, imagem de capa (com texto alternativo), seções estruturadas de contexto/problema, solução e resultados/métricas (com formatação rica sanitizada incluindo títulos, listas, links e blocos de código), galeria de imagens (quando houver, com visualização ampliada navegável por teclado e fechamento por tecla Escape), links de repositório/demo (exibidos apenas quando preenchidos) e chamada final de contato.

  Cenário 5.2 — Projeto inexistente, excluído ou em rascunho:
    Dado que um visitante não autenticado acessa uma URL pública de projeto inexistente, excluído ou com status "rascunho"
    Quando a página é solicitada
    Então o sistema retorna erro 404 real com página amigável em pt-BR e links de retorno para a página principal e para o catálogo de projetos, sem revelar se um rascunho existe.

RF-06 (Download do CV em PDF):
  Cenário 6.1 — CV cadastrado:
    Dado que existe um arquivo de CV em PDF ativo cadastrado pelo proprietário e o visitante visualiza a seção Hero ou Sobre / Trajetória com o botão exibindo formato PDF e tamanho aproximado
    Quando o visitante aciona o botão de download do currículo
    Então o arquivo PDF vigente é disponibilizado para download ou visualização sem erros.

  Cenário 6.2 — Nenhum CV cadastrado:
    Dado que nenhum arquivo de CV em PDF está cadastrado (estado inicial ou após remoção)
    Quando um visitante acessa o portfólio
    Então o botão de download do CV permanece oculto tanto na Hero quanto em Sobre / Trajetória, evitando qualquer link quebrado ou estado de erro.

RF-07 (Links Diretos de Contato):
  Cenário 7.1 — Exibição dos canais diretos:
    Dado que um visitante acessa a seção de Contato (ou rodapé)
    Quando visualiza os canais diretos disponíveis
    Então encontra links funcionais para LinkedIn, GitHub e e-mail, sem exibição de link de WhatsApp no MVP.

  Cenário 7.2 — Cópia rápida do endereço de e-mail:
    Dado que um visitante visualiza os canais diretos na seção de Contato
    Quando aciona o controle "Copiar e-mail"
    Então o endereço de e-mail é copiado para a área de transferência e o visitante recebe confirmação visual e anúncio acessível para leitores de tela.

RF-08 (Formulário de Contato com Resiliência e LGPD):
  Cenário 8.1 — Envio válido com e-mail operacional:
    Dado que um visitante preenche nome, e-mail válido e mensagem no formulário de contato (que exibe aviso visível de privacidade informando finalidade de resposta e retenção de até 12 meses ou exclusão sob demanda)
    Quando submete o formulário dentro do limite de taxa e passando pela verificação anti-spam acessível
    Então o botão indica estado de envio (bloqueando duplo clique), a mensagem é persistida na caixa de entrada do painel administrativo, uma notificação é disparada ao e-mail pessoal do proprietário e o visitante recebe confirmação clara de recebimento.

  Cenário 8.2 — Envio válido com falha na notificação por e-mail:
    Dado que o visitante envia uma mensagem válida e o serviço de disparo de e-mail falha temporariamente
    Quando a persistência na caixa de entrada do painel administrativo é concluída com sucesso
    Então o visitante ainda recebe confirmação de recebimento (sem perder a mensagem) e o registro na caixa de entrada fica marcado com alerta de falha no envio da notificação por e-mail.

  Cenário 8.3 — Validação de campos inválidos:
    Dado que um visitante tenta enviar o formulário com campos obrigatórios vazios ou e-mail em formato inválido
    Quando aciona o envio
    Então o envio é impedido, cada campo inválido exibe mensagem explicativa vinculada ao respectivo rótulo e o resumo do erro é anunciado de forma acessível para leitores de tela.

RF-09 (Alternância de Tema Dark + Light):
  Cenário 9.1 — Detecção inicial pelo sistema operacional:
    Dado que um visitante acessa o portfólio pela primeira vez sem escolha prévia salva
    Quando a página carrega
    Então o tema inicial acompanha a preferência de cores do sistema operacional (Dark ou Light) sem troca visual brusca.

  Cenário 9.2 — Alternância manual e persistência:
    Dado que um visitante visualiza o portfólio em qualquer página pública
    Quando aciona o controle acessível de alternância de tema e retorna ao site em uma visita posterior
    Então a interface alterna imediatamente entre Dark e Light mantendo contraste >= WCAG 2.1 AA e preserva a escolha manual nas visitas seguintes.

RF-10 (Autenticação, Logout, Força Bruta e Recuperação de Acesso no Painel Administrativo):
  Cenário 10.1 — Login válido:
    Dado que o proprietário acessa a tela de autenticação da área administrativa
    Quando informa credenciais válidas
    Então obtém sessão autenticada com acesso às funcionalidades administrativas.

  Cenário 10.2 — Logout explícito:
    Dado que o proprietário possui uma sessão autenticada ativa no painel administrativo
    Quando aciona "Sair" (logout)
    Então a sessão é invalidada imediatamente e tentativas subsequentes de acessar rotas administrativas redirecionam para a tela de autenticação.

  Cenário 10.3 — Acesso não autenticado ou sessão expirada em rotas administrativas:
    Dado que um usuário não autenticado (ou com sessão expirada) tenta acessar qualquer rota ou operação administrativa (incluindo pré-visualização administrativa de rascunho, caixa de entrada ou exportação de backup)
    Quando a solicitação é recebida
    Então o acesso é bloqueado integralmente sem expor dados privados e o usuário é direcionado à tela de autenticação (mantendo erro 404 real para URLs públicas de rascunho conforme Cenário 5.2).

  Cenário 10.4 — Credenciais inválidas e proteção contra força bruta:
    Dado que ocorrem tentativas consecutivas de autenticação com credenciais inválidas atingindo o limiar configurado (referência: 5 falhas consecutivas, calibrável em PQ-11)
    Quando uma nova tentativa é submetida durante a janela de bloqueio (referência: 15 minutos)
    Então o acesso permanece temporariamente bloqueado com mensagem genérica que não revela qual parte da credencial falhou.

  Cenário 10.5 — Recuperação segura de acesso:
    Dado que o proprietário solicita recuperação de acesso na tela de autenticação dentro do limite de taxa
    Quando envia a solicitação de recuperação
    Então recebe fluxo seguro de redefinição no canal cadastrado do proprietário enquanto a interface exibe confirmação genérica sem revelar se a conta/e-mail existe.

RF-11 (Gestão Completa de Projetos no Painel Administrativo):
  Cenário 11.1 — Salvar rascunho mínimo e pré-visualizar:
    Dado que o proprietário autenticado abre o formulário de novo projeto
    Quando preenche ao menos o título e aciona "Salvar rascunho"
    Então o projeto é salvo com status "rascunho" (invisível ao público e retornando 404 na URL pública), um slug inicial é sugerido automaticamente e o proprietário pode abrir uma pré-visualização autenticada do estudo de caso renderizado.

  Cenário 11.2 — Publicação completa com mídia:
    Dado que o proprietário edita um projeto no painel administrativo
    Quando preenche título, slug único, resumo, pelo menos 1 área (Full-Stack, Ciência de Dados ou RPA), contexto/problema, solução, resultados/métricas (em texto rico estruturado sanitizado), tags/stack, imagem de capa (<= 2 MB, formato rasterizado comum sem SVG) com texto alternativo obrigatório, opcionalmente até 5 imagens de galeria (<= 2 MB cada com texto alternativo obrigatório), mês/ano opcional, links opcionais (GitHub/demo) e opção de destaque na home, e aciona "Publicar"
    Então o projeto passa a "publicado", torna-se visível nas listagens públicas e no estudo de caso, e tem sua entrada refletida no índice público de URLs dentro do SLA de até 5 minutos.

  Cenário 11.3 — Bloqueio de publicação incompleta, sem alt text ou com slug duplicado:
    Dado que o proprietário tenta publicar um projeto sem algum campo essencial, sem área vinculada, com imagem sem texto alternativo ou com slug já utilizado por outro projeto
    Quando aciona "Publicar" (ou "Salvar" com slug duplicado)
    Então a ação é bloqueada com indicação acessível dos campos inválidos ou do conflito de slug, preservando a opção de salvar como "rascunho" quando houver título e slug válido.

  Cenário 11.4 — Estabilidade de URL após edição de título e gestão de mídia:
    Dado que existe um projeto cadastrado com slug e imagens associadas
    Quando o proprietário edita o título, substitui a imagem de capa (ou a remove apenas se o projeto estiver em "rascunho", já que remoção de capa sem substituição é bloqueada em projetos "publicados") e opcionalmente adiciona, substitui ou remove imagens da galeria, salvando em seguida
    Então o slug original permanece inalterado (salvo edição explícita no campo de slug) e as alterações de mídia são refletidas corretamente no estudo de caso sem deixar arquivos órfãos.

  Cenário 11.5 — Ocultação de projeto publicado para rascunho:
    Dado que existe um projeto com status "publicado"
    Quando o proprietário altera o status para "rascunho" (inclusive pelo fluxo rápido em mobile >= 360 px)
    Então os dados do projeto são preservados no painel, a URL pública passa a retornar erro 404 para visitantes não autenticados e o projeto é removido das listagens e do índice público de URLs em até 5 minutos.

  Cenário 11.6 — Exclusão definitiva de projeto com confirmação:
    Dado que existe um projeto cadastrado (publicado ou rascunho) com mídias associadas
    Quando o proprietário aciona "Excluir projeto" e confirma no diálogo modal acessível
    Então o projeto e todas as mídias associadas são removidos definitivamente e a URL pública deixa de existir (retornando erro 404 e saindo do índice público em até 5 minutos).

  Cenário 11.7 — Aviso ao sair do editor com alterações não salvas:
    Dado que o proprietário modificou campos no editor de projeto sem salvar
    Quando tenta sair ou navegar para fora do editor
    Então o sistema exibe um aviso acessível solicitando confirmação antes de descartar as alterações não salvas.

RF-12 (Gestão do CV em PDF no Painel Administrativo):
  Cenário 12.1 — Envio e substituição válidos:
    Dado que o proprietário autenticado acessa a área de gerenciamento de CV
    Quando envia um arquivo PDF válido com tamanho <= 5 MB
    Então o sistema valida o tipo real do arquivo, substitui o CV vigente (se houver), registra a data/hora da última atualização e passa a disponibilizar o novo PDF nos botões públicos de download.

  Cenário 12.2 — Remoção do CV:
    Dado que existe um CV ativo cadastrado
    Quando o proprietário aciona "Remover CV" e confirma no diálogo modal acessível
    Então o arquivo é removido e o botão de download de CV é automaticamente ocultado no site público.

RF-13 (Caixa de Entrada de Mensagens no Painel Administrativo):
  Cenário 13.1 — Listagem cronológica e estado vazio:
    Dado que o proprietário autenticado acessa a caixa de entrada no painel (inclusive em mobile >= 360 px)
    Quando a listagem é carregada
    Então as mensagens recebidas aparecem ordenadas da mais recente para a mais antiga (exibindo remetente, e-mail, data/hora, conteúdo sanitizado, estado lida/não lida e eventual alerta de falha na notificação por e-mail), ou um estado vazio informativo é exibido quando ainda não houver mensagens.

  Cenário 13.2 — Alternância de estado lida/não lida:
    Dado que o proprietário visualiza uma mensagem na caixa de entrada
    Quando aciona o controle de alternar entre "lida" e "não lida"
    Então o estado de leitura da mensagem é atualizado imediatamente e persiste ao recarregar o painel.

  Cenário 13.3 — Exclusão definitiva de mensagem (higiene e LGPD):
    Dado que o proprietário seleciona uma mensagem na caixa de entrada
    Quando aciona "Excluir mensagem" e confirma no diálogo modal acessível
    Então a mensagem é removida definitivamente da caixa de entrada e não aparece mais nas listagens nem em futuras exportações de backup.

RF-14 (Exportação Manual de Backup no Painel Administrativo):
  Dado que o proprietário autenticado acessa a ação de exportação de backup no painel (existindo ou não projetos e mensagens cadastrados)
  Quando aciona "Exportar backup"
  Então recebe para download um arquivo estruturado e legível válido contendo 100% dos projetos cadastrados (incluindo rascunhos, metadados e manifesto/referências de mídias) e 100% das mensagens atuais da caixa de entrada (ou coleções vazias quando ainda não houver registros), acompanhado de aviso discreto sobre guarda segura e governança LGPD ao armazenar cópias locais com dados pessoais.
```

### Medidas por RNF

| RNF | Categoria | Medida (limiar) | Como medir | Status | Origem |
|-----|-----------|-----------------|------------|--------|--------|
| RNF-01 | Desempenho | Core Web Vitals na faixa "Bom" em desktop e mobile nas páginas públicas: LCP <= 2,5 s, INP <= 200 ms, CLS <= 0,1 | Auditoria automatizada de Core Web Vitals em ambiente de homologação/produção simulando desktop e mobile nas páginas públicas (Home, Catálogo e Estudo de Caso) | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-02 | SEO | 100% das páginas públicas entregam título, descrição, URL canônica, imagem de prévia (capa ou fallback padrão) e idioma `pt-BR` no documento inicial sem depender de scripts no navegador; índice público de URLs atualizado em até 5 minutos após publicar/ocultar/excluir; área administrativa 100% bloqueada para indexação; resposta 404 real para URLs inexistentes/excluídas/rascunho | Inspeção do documento inicial retornado sem execução de scripts no navegador, validação do índice de URLs públicas e diretivas de não indexação, verificação de prévia de compartilhamento social e testes automatizados de resposta 404 e SLA <= 5 min | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-03 | Acessibilidade | Páginas públicas: 0 violações críticas/sérias em WCAG 2.1 AA, contraste >= 4,5:1 (texto normal) e >= 3:1 (texto grande/componentes) nos temas Dark e Light, 100% de imagens de conteúdo com `alt text`, navegação completa por teclado e respeito à preferência de movimento reduzido. Painel administrativo: 100% dos controles acessíveis por teclado, rótulos explícitos, contraste >= 4,5:1 / >= 3:1 e feedback acessível de erros | Auditoria automatizada de conformidade WCAG 2.1 AA combinada a roteiro de validação manual com teclado e leitor de tela nas jornadas críticas (Home, Catálogo, Estudo de Caso, CV, Formulário e Painel) em ambos os temas | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-04 | Usabilidade | Páginas públicas: 0 ocorrências de rolagem horizontal não intencional nem sobreposição de texto entre 360 px e >= 1440 px em Dark e Light. Painel administrativo: tarefas prioritárias (ler/gerir caixa de entrada e listar/alterar status de projeto) 100% executáveis a partir de 360 px sem rolagem horizontal bloqueante | Inspeção visual e testes responsivos em viewports de referência (360 px, 768 px, 1024 px e 1440 px) nas páginas públicas e no painel administrativo | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-05 | Segurança | 100% das rotas/operações administrativas, leitura de rascunhos, caixa de entrada e exportação de backup bloqueadas sem sessão válida; única escrita pública = formulário `RF-08`; tráfego 100% sob HTTPS; validação de tipo real e tamanho (CV <= 5 MB; imagem <= 2 MB, formatos rasterizados sem SVG conforme [[00-perguntas-em-aberto#^pq-11\|PQ-11]]); 0 execuções de script em testes de payload XSS; proteção anti-spam sem violar WCAG 2.1 AA; comportamento obrigatório de expiração de sessão, lockout contra força bruta, rate limit e fluxo seguro de recuperação de acesso sem enumeração de conta (referências: 24h/2h, 5 falhas/15 min, 5 envios/h — calibráveis na Fase 3 em [[00-perguntas-em-aberto#^pq-11\|PQ-11]]) | Suite de testes automatizados de segurança/integração (acesso anônimo, sessão expirada, força bruta, recuperação de acesso sem enumeração, rate limit, upload adulterado, payloads XSS), verificação de HTTPS/redirecionamento e checagem de acessibilidade do mecanismo anti-spam | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-06 | Custo | Fatura mensal recorrente de hospedagem e serviços auxiliares = US$ 0,00/mês sob premissa de até 10 mil visitas/mês, até 50 projetos e até 100 mensagens/mês (excluindo renovação anual do domínio próprio), com alerta/teto preventivo de gastos ativo | Simulação de consumo na Fase 3 contra as cotas gratuitas permanentes + conferência mensal de faturamento e disparo de teste do alerta de orçamento antes da entrada em produção | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-07 | Disponibilidade | >= 99,5% mensal de respostas bem-sucedidas nas páginas públicas (equivalente a no máximo ~3h36 de indisponibilidade não planejada/mês), excluindo janelas programadas de manutenção | Monitoramento periódico externo (dentro da meta de custo zero de `RNF-06`) das páginas públicas (Home, Catálogo e, quando disponível, Estudo de Caso publicado) com apuração mensal | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-08 | Durabilidade | 0 perda de projetos, mídias, CV ou mensagens após atualizações da aplicação; exportação manual (`RF-14`) entrega 100% dos registros atuais de projetos (com manifesto de mídias) e mensagens em arquivo íntegro e legível, permitindo restauração junto aos originais locais sob guarda do proprietário | Teste de regressão de persistência entre atualizações + teste periódico de geração, leitura e conferência de completude (100% dos registros) do arquivo de backup exportado | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| RNF-09 | Segurança | 100% dos envios pelo formulário precedidos por aviso visível de privacidade/finalidade (retenção máxima de 12 meses ou exclusão sob demanda); 0 rastreadores ou cookies não essenciais carregados no MVP; exclusão definitiva efetivada na caixa de entrada após confirmação (`RF-13`); cumprimento do limite de retenção de 12 meses garantido pelo mecanismo operacional definido em [[00-perguntas-em-aberto#^pq-11\|PQ-11]] (notificações já entregues no e-mail pessoal exigem exclusão manual externa em caso de solicitação do titular) | Checklist de inspeção do formulário e dos armazenamentos no navegador (verificando ausência de rastreadores/cookies não essenciais) + teste de exclusão definitiva na caixa de entrada + verificação do mecanismo de expiração/sinalização de 12 meses (`PQ-11`) e do aviso LGPD na exportação | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |

### Fluxos de usuário (UX)

| Fluxo | Jornada (passos) | Critério de usabilidade / acessibilidade | Status | Origem |
|-------|------------------|------------------------------------------|--------|--------|
| UX-01 — Descoberta e avaliação técnica (Visitante) | 1. Acessa Home → 2. Lê Hero (posicionamento Full-Stack/Dados/RPA) → 3. Percorre Sobre, Habilidades e projetos em destaque (até 3) → 4. Acessa "Ver todos os projetos" → 5. Filtra por área desejada → 6. Abre estudo de caso completo (lê problema, solução, resultados, galeria e links) | Atalho inicial para pular ao conteúdo principal; regiões estruturais identificáveis (cabeçalho, navegação, conteúdo principal, rodapé); título principal único por página; foco visível na navegação por teclado; filtro refletido na URL; trilha de navegação no estudo de caso; galeria ampliada com foco contido e fechamento por Escape | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| UX-02 — Download do currículo (Recrutador) | 1. Identifica ação de CV na Hero ou na seção Sobre / Trajetória (visível apenas se houver PDF ativo) → 2. Lê rótulo indicando formato PDF e tamanho → 3. Aciona download/abertura do currículo | Rótulo explícito (não genérico); acionável por teclado; ocultado sem deixar espaço quebrado quando não houver CV cadastrado | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| UX-03 — Contato com o desenvolvedor (Recrutador / Cliente) | 1. Navega até Contato → 2. Opção A: aciona link direto (LinkedIn, GitHub, e-mail) ou copia o e-mail em 1 clique → 3. Opção B: lê aviso de privacidade LGPD, preenche nome/e-mail/mensagem e envia formulário → 4. Visualiza estado de envio e confirmação clara | Rótulos explícitos (sem depender só de texto de exemplo interno); validação associada a cada campo com anúncio automático para leitores de tela; botão desabilitado durante envio evitando duplicidade; proteção anti-spam acessível; confirmação de cópia de e-mail anunciada visualmente e para leitores de tela | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| UX-04 — Troca de tema visual (Visitante) | 1. Entra com tema alinhado ao sistema operacional → 2. Aciona controle de tema no cabeçalho → 3. Interface alterna entre Dark e Light e memoriza escolha | Controle com estado atual anunciado de forma acessível; contraste >= 4,5:1 / >= 3:1 preservado em ambos os temas; sem piscar brusco de tema no carregamento; respeita preferência de movimento reduzido | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| UX-05 — Publicação e manutenção de projetos e CV (Proprietário) | 1. Autentica-se no painel administrativo → 2. Cria projeto (salva rascunho apenas com título) → 3. Completa estudo de caso, envia/substitui capa + até 5 imagens com `alt text`, define destaque/mês-ano → 4. Abre pré-visualização autenticada → 5. Publica ou oculta (ação rápida de status também utilizável em mobile >= 360 px) ou exclui com confirmação → 6. Opcionalmente envia/substitui/remove CV em PDF → 7. Encerra sessão (logout) | Formulário com rótulos claros, indicação explícita de campos obrigatórios vs. opcionais (NDA), validação imediata de tamanho/tipo/alt text, aviso ao sair com alterações não salvas, diálogo modal acessível (foco contido + Escape) antes de excluir projeto ou CV, e lista/troca rápida de status utilizável a partir de 360 px sem rolagem horizontal bloqueante | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| UX-06 — Triagem da caixa de entrada e backup (Proprietário) | 1. Acessa painel (inclusive em mobile >= 360 px) → 2. Abre Caixa de Entrada → 3. Identifica mensagens não lidas e eventuais alertas de falha no e-mail → 4. Lê conteúdo, marca lida/não lida ou exclui definitivamente com confirmação → 5. Aciona "Exportar backup" quando desejar salvar cópia local | Layout utilizável a partir de 360 px sem rolagem horizontal bloqueante; distinção clara de não lida (não dependente apenas de cor); confirmação acessível antes da exclusão; lembrete discreto de LGPD na exportação | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |

#### Mapa de páginas e indexação (SEO)

| Página / Rota conceitual | Acesso | Indexação SEO | Metadados essenciais no carregamento inicial | Status | Origem |
|--------------------------|--------|---------------|----------------------------------------------|--------|--------|
| Página principal (`/`) | Público | Indexável (no índice público) | Título próprio + descrição focada em Full-Stack, Ciência de Dados e RPA + URL canônica + imagem padrão de prévia social + dados estruturados de perfil profissional + idioma `pt-BR` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| Catálogo de projetos (`/projetos` e filtro por área `?area=...`) | Público | Indexável (URL base canônica no índice público) | Título e descrição do catálogo + URL canônica apontando para `/projetos` (evitando duplicidade de parâmetros) + imagem padrão de prévia social + idioma `pt-BR` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| Estudo de caso (`/projetos/<slug>`) | Público (somente `publicado`) | Indexável (no índice público quando `publicado`) | Título e resumo do projeto + URL canônica do `slug` + imagem de capa do projeto como prévia social (ou fallback padrão) + dados estruturados de projeto e trilha de navegação + idioma `pt-BR` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| Página de erro 404 | Público (slug inexistente, excluído ou rascunho) | Não indexável | Resposta de erro 404 real + links claros de recuperação (Início e Catálogo) | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| Área administrativa (login, projetos, CV, caixa de entrada, preview, backup — rota exata fechada em [[00-perguntas-em-aberto#^pq-11\|PQ-11]]) | Restrito ao proprietário autenticado | Bloqueada (fora do índice público + diretiva explícita de não indexação) | Sem exposição de conteúdo público nem prévia social | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |

#### Wireframes textuais de baixa fidelidade

> **Status:** `Confirmado` · **Origem:** [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]].

**1. Página principal (`/`):**
```text
[Atalho: Pular para conteúdo principal]
+-------------------------------------------------------------------+
| [Marca/Nome]    [Sobre] [Habilidades] [Projetos] [Contato] [Tema] |
+-------------------------------------------------------------------+
| HERO                                                              |
| Nome + Posicionamento: Full-Stack · Ciência de Dados · RPA        |
| Resumo de proposta de valor (1-2 frases diretas)                  |
| [Ver Projetos]  [Entrar em Contato]  [Baixar CV (PDF, X KB)*]     |
+-------------------------------------------------------------------+
| SOBRE / TRAJETÓRIA                                                |
| Narrativa concisa + marcos de experiência e formação              |
| [Baixar CV (PDF, X KB)*]                                          |
+-------------------------------------------------------------------+
| HABILIDADES / COMPETÊNCIAS                                        |
| [Full-Stack]      | [Ciência de Dados]      | [RPA]               |
+-------------------------------------------------------------------+
| PROJETOS EM DESTAQUE (até 3 cards — ou estado vazio elegante)     |
| [Card 1: Capa, Área, Título, Resumo, Tags] [Card 2] [Card 3]      |
| -> Link: Ver todos os projetos (/projetos)                        |
+-------------------------------------------------------------------+
| CONTATO                                                           |
| Links diretos: [LinkedIn] [GitHub] [E-mail + Copiar]              |
| Formulário: [Nome] [E-mail] [Mensagem]                            |
| Aviso de privacidade LGPD (finalidade + retenção até 12 meses)    |
| [Enviar mensagem]                                                 |
+-------------------------------------------------------------------+
| Rodapé: créditos, idioma pt-BR e links essenciais                 |
+-------------------------------------------------------------------+
* Botão de CV oculto quando não houver arquivo cadastrado.
```

**2. Catálogo de projetos (`/projetos`) e Estudo de caso (`/projetos/<slug>`):**
```text
CATÁLOGO (/projetos)
[Início > Projetos]
Título: Projetos
Filtros: (Todas) (Full-Stack) (Ciência de Dados) (RPA)
[Grade responsiva de cards publicados — mais recentes primeiro]
(ou estado vazio global sem projetos publicados / estado vazio da área filtrada com botão "Ver todas as áreas")

ESTUDO DE CASO (/projetos/<slug>)
[Início > Projetos > Título do Projeto]
Área(s) · Mês/Ano (opcional) · [Ver Demo*] [Repositório*]
Título + Resumo
[Imagem de capa com alt text]
1. Contexto e Problema (texto rico estruturado)
2. Solução Adotada (texto rico estruturado + blocos de código)
3. Resultados e Métricas
4. Competências / Stack (tags)
5. Galeria de Imagens* (até 5 imagens, ampliação acessível)
<- Voltar para Projetos   |   CTA: Vamos conversar sobre um projeto?
* Elementos opcionais ocultos quando não informados (suporte a NDA).
```

**3. Painel administrativo autenticado (visão conceitual):**
```text
+-------------------------------------------------------------------+
| [Painel Admin]   [Projetos] [CV] [Mensagens (N)] [Backup]  [Sair] |
+-------------------------------------------------------------------+
| ABA PROJETOS (lista e troca rápida de status utilizáveis >=360px):|
| [+ Novo projeto]                                                  |
| Lista: Título | Área(s) | Status (Rascunho/Publicado) | Destaque  |
|        Ações: [Editar] [Preview] [Publicar/Ocultar] [Excluir]     |
|-------------------------------------------------------------------|
| ABA CV: Estado atual (PDF, tamanho, atualizado em DD/MM/AAAA)     |
|        [Enviar/Substituir PDF (<= 5 MB)]  [Remover CV*]           |
|-------------------------------------------------------------------|
| ABA MENSAGENS (otimizada mobile >= 360 px):                       |
| Lista: [Não lida/Lida] Nome · E-mail · Data · [Alerta e-mail*]    |
|        Conteúdo sanitizado · [Marcar lida/não lida] [Excluir]     |
|-------------------------------------------------------------------|
| BACKUP: [Exportar projetos e mensagens] + lembrete LGPD           |
+-------------------------------------------------------------------+
* [Remover CV*] exibido apenas quando houver CV ativo; [Alerta e-mail*] exibido apenas quando a notificação por e-mail tiver falhado.
```

### Cenários de exceção, erro e abuso (segurança)

| ID | Cenário | Comportamento esperado | Requisitos relacionados | Status | Origem |
|----|---------|------------------------|-------------------------|--------|--------|
| EX-01 | Acesso não autenticado a área administrativa, rascunho, caixa de entrada ou backup | Bloqueio integral sem vazamento de dados; URLs públicas de rascunho retornam erro 404; rotas administrativas (inclusive preview administrativo) redirecionam para autenticação | `RF-10`, `RNF-05`, `RB-01`, `RB-02` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-02 | Sessão expirada durante edição de projeto no painel | Ação de salvamento é recusada com aviso claro de sessão expirada e orientação para autenticar-se novamente sem corromper dados já persistidos | `RF-10`, `RF-11`, `RNF-05` | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-03 | Tentativas repetidas de força bruta no login ou abuso na recuperação de acesso | Bloqueio temporário após excesso de tentativas falhas (referência: 5 falhas / 15 min, calibrável em [[00-perguntas-em-aberto#^pq-11\|PQ-11]]) e limitação de pedidos de recuperação com resposta genérica (sem enumeração de conta) | `RF-10`, `RNF-05` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-04 | Spam ou flood de envios no formulário de contato | Bloqueio de envios acima da taxa permitida (referência: 5 envios/hora por origem, calibrável em [[00-perguntas-em-aberto#^pq-11\|PQ-11]]) e rejeição por proteção anti-spam acessível (WCAG 2.1 AA), retornando mensagem clara ao usuário | `RF-08`, `RNF-03`, `RNF-05`, `RNF-06` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-05 | Tentativa de injeção de script (XSS) em mensagem de contato ou texto rico do projeto | Conteúdo é sanitizado/escapado antes da exibição tanto nas páginas públicas quanto na caixa de entrada do painel, impedindo qualquer execução de script | `RF-05`, `RF-08`, `RF-11`, `RF-13`, `RNF-05` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-06 | Upload de arquivo inválido (PDF adulterado, imagem SVG/executável, arquivo acima de 5 MB para CV ou 2 MB para imagem, ou mais de 5 imagens na galeria) | Rejeição na validação do sistema antes da gravação (após checagem do tipo real e tamanho), com mensagem acessível explicando o limite ou formato aceito, sem sobrescrever arquivos válidos existentes | `RF-11`, `RF-12`, `RNF-05` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-07 | Tentativa de publicar projeto incompleto ou com imagem sem texto alternativo | Publicação é bloqueada com destaque acessível dos campos faltantes (incluindo `alt text` obrigatório), mantendo a possibilidade de salvar como `rascunho` se houver título | `RF-11`, `RNF-03`, `RB-04`, `RB-07`, `RB-11` | Confirmado | [[01-requisitos#Regras de negócio (RB)]], [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-08 | Conflito de `slug` duplicado ao criar ou alterar URL de projeto | Sistema impede duplicação, informa que o identificador já está em uso e sugere/solicita um `slug` único | `RF-11`, `RB-07`, `RB-09` | Confirmado | [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-09 | Falha no disparo de e-mail do formulário de contato após gravação na caixa de entrada | Mensagem permanece salva na caixa de entrada com sinalização de falha de e-mail; visitante recebe confirmação de recebimento para evitar reenvios duplicados | `RF-08`, `RF-13`, `RB-06` | Confirmado | [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-10 | Serviço de persistência ou armazenamento de mídia temporariamente indisponível | Exibe mensagem clara e acessível de indisponibilidade temporária permitindo nova tentativa, sem marcar sucesso falso nem perder dados já gravados | `RF-08`, `RF-11`, `RF-12`, `RF-13`, `RF-14`, `RNF-07`, `RNF-08` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-11 | Visitante acessa URL inexistente, projeto excluído ou projeto em rascunho | Retorna erro 404 real (não indexável) com página amigável e atalhos para Início e Catálogo de projetos | `RF-05`, `RNF-02`, `RB-02` | Confirmado | [[01-requisitos#Requisitos Não Funcionais (RNF)]], [[01-requisitos#Regras de negócio (RB)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| EX-12 | Proprietário tenta sair do editor de projeto com alterações não salvas | Exibe aviso de confirmação antes de descartar alterações não salvas | `RF-11` | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |

### Dependências e priorização

| Bloco | Escopo funcional | Depende de | Justificativa de ordem | Status | Origem |
|-------|------------------|------------|------------------------|--------|--------|
| **Bloco 1 — Núcleo público e fundação visual/SEO/A11y** | `RF-01`, `RF-02`, `RF-03`, `RF-07`, `RF-09` + fundação de `RNF-01` a `RNF-04` (layout responsivo, tema Dark/Light, metadados iniciais, página 404) | Fases 3 e 4 concluídas | Coloca o portfólio apresentável no ar rapidamente com SEO e acessibilidade desde o primeiro entregável | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| **Bloco 2 — Autenticação e gestão de projetos + vitrine dinâmica** | `RF-10`, `RF-11`, `RF-04`, `RF-05` + `RNF-02` (índice dinâmico <= 5 min), `RNF-05` (Auth/uploads/XSS), `RB-01` a `RB-04`, `RB-07` a `RB-11` | Bloco 1 | Entrega o diferencial central do projeto: cadastrar projetos pelo site com catálogo filtrável e estudos de caso | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| **Bloco 3 — Currículo (CV) e contato resiliente (LGPD)** | `RF-12`, `RF-06`, `RF-08`, `RF-13` + `RNF-05` (rate limit/anti-spam acessível), `RNF-09` (LGPD) | Bloco 2 (autenticação e painel prontos) | Completa a jornada de conversão para recrutadores (CV) e clientes (formulário + caixa de entrada) | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |
| **Bloco 4 — Durabilidade, backup e fechamento operacional** | `RF-14` + `RNF-06` (conferência custo US$ 0,00 + alerta de orçamento), `RNF-07` (monitoramento), `RNF-08` (teste de exportação/integridade) | Blocos 2 e 3 (dados de projetos e mensagens existentes) | Garante preservação de dados, governança LGPD e segurança financeira antes da liberação pública | Confirmado | [[01-requisitos#Requisitos Funcionais (RF)]], [[02-insumo-especificacao#Itens derivados de especificação propostos para validação no Gate final]] |

## Decisões e racional

| Decisão | Descartou | Motivo | Origem |
|---------|-----------|--------|--------|
| CV em PDF `<= 5 MB`, até 6 imagens/projeto (1 capa + 5 galeria, `<= 2 MB` cada, formatos comuns sem SVG) e texto rico estruturado (títulos, listas, links e blocos de código) | Limites mais enxutos com texto simples sem blocos de código; limites mais amplos (CV `<= 10 MB` e até 10 imagens `<= 5 MB` cada) | Permite estudos de caso técnicos completos para Full-Stack, Ciência de Dados e RPA (com código e capturas) protegendo desempenho (`RNF-01`), segurança (sem SVG) e cota de custo zero (`RNF-06`) | [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]] |
| Até 3 projetos em destaque na página principal, ordenados do mais recente ao mais antigo (com mês/ano opcional) | Até 6 destaques com ordenação manual; até 4 destaques pela data de publicação | Mantém a página principal enxuta e equilibrada para representar as 3 frentes, sem exigir manutenção de ordenação manual no MVP | [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]] |
| Premissa de volume de portfólio pessoal (até 10 mil visitas/mês, até 50 projetos, até 100 mensagens/mês) e SLA de atualização do site/índice SEO em até 5 minutos | Tráfego de até 50 mil visitas/mês com atualização imediata (`< 10 s`); tráfego de até 2 mil visitas/mês com atualização em até 15 minutos | Oferece margem confortável de crescimento e atualização rápida sem impor restrições que inviabilizem arquiteturas de custo zero na Fase 3 | [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]] |
| Retenção LGPD de até 12 meses (ou exclusão sob demanda) e comportamento obrigatório de segurança na Fase 2 com limiares de referência (24h/2h, 5 falhas/15 min, 5 envios/h) ajustáveis na Fase 3 | Fechar todos os números de segurança rigidamente na Fase 2 (padrão ou mais rígido de 6 meses / 4h / 3 falhas) | Fecha o compromisso legal/funcional de privacidade e os comportamentos de proteção agora, preservando flexibilidade para alinhar limiares finos aos serviços escolhidos na Fase 3 (`PQ-11`) | [[02-insumo-especificacao#Fechamento de PQ-10 (Parâmetros operacionais da Fase 2)]] |

## Perguntas em aberto

Índice central em [[00-perguntas-em-aberto]].
- **Resolvida na Fase 2:** [[00-perguntas-em-aberto#^pq-10|PQ-10]].
- **Técnicas / Design (adiadas para Fases 3, 4 e 7):** [[00-perguntas-em-aberto#^pq-04|PQ-04]], [[00-perguntas-em-aberto#^pq-05|PQ-05]], [[00-perguntas-em-aberto#^pq-06|PQ-06]], [[00-perguntas-em-aberto#^pq-11|PQ-11]].

## Definição de pronto (fase concluída)
- [x] cada RF com critérios de aceite em Dado/Quando/Então
- [x] cada RNF com medida verificável (limiar + como medir)
- [x] fluxos de usuário principais levantados, com critério de usabilidade/acessibilidade
- [x] cenários de exceção, erro e abuso (segurança) levantados
- [x] nenhuma decisão de tecnologia no documento
- [x] todo item com Origem rastreável (rigor — duplo PASS em verificação adversarial)
- [x] nenhum item sem suporte na auditoria (rigor — duplo PASS em verificação adversarial)
- [x] usuário validou item a item (rigor — gate humano final aprovado em 2026-12-24)

## Próximos passos
Avançar para a **Fase 3 — Arquitetura** (`doc/vault/engenharia-software/03-arquitetura.md`), resolvendo `PQ-04`, `PQ-05` e `PQ-11` (escolha de stack web, topologia compatível com as restrições de hospedagem e custo operacional US$ 0,00/mês da Fase 1, modelagem de dados, contratos de API, arquitetura de UI/UX/SEO/Acessibilidade e arquitetura de Segurança).

## Navegação
← Anterior: [[01-requisitos]] · → Próxima: [[03-arquitetura]]
