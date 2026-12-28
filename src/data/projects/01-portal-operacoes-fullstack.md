---
slug: portal-operacoes-fullstack
title: Portal Web de Operações e Gestão de Fluxos
summary: Aplicação web full-stack para centralizar solicitações operacionais, trilhas de auditoria e relatórios em tempo real com foco em clareza e baixa latência.
areas: [fullstack]
tags: [TypeScript, Astro, Node.js, PostgreSQL, Tailwind CSS, API REST]
projectDate: 2026-08
featured: true
status: published
publishedAt: 2026-08-15T12:00:00.000Z
updatedAt: 2026-08-15T12:00:00.000Z
repoUrl: https://github.com/christian-s-barbosa
coverImage: /images/projects/fullstack-portal.svg
coverAlt: Diagrama da arquitetura full-stack do Portal de Operações com cliente web, API REST e PostgreSQL
---

## Contexto e Problema

Equipes operacionais gerenciavam centenas de solicitações mensais espalhadas entre planilhas compartilhadas e trocas de e-mail. Isso gerava retrabalho frequente, ausência de histórico auditável e dificuldade para medir SLA de atendimento.

O objetivo foi construir um portal web enxuto que substituísse o fluxo manual sem aumentar o custo operacional ou a complexidade de manutenção.

## Solução Adotada

A aplicação foi estruturada em camadas com separação clara entre domínio, casos de uso e adaptadores de persistência, com contratos validados de ponta a ponta:

- **Interface acessível (WCAG 2.1 AA):** formulários semânticos, navegação por teclado e modo Dark/Light para uso contínuo.
- **API tipada com validação estrita:** rejeição antecipada de payloads malformados e padronização de erros de negócio.
- **Trilha de auditoria imutável:** toda mudança de status registra autor, carimbo de data/hora e justificativa.

```ts
export interface WorkflowTransition {
  readonly ticketId: string;
  readonly fromStatus: 'open' | 'in_progress';
  readonly toStatus: 'in_progress' | 'resolved';
  readonly actorId: string;
}

export function canTransition(transition: WorkflowTransition): boolean {
  return transition.fromStatus !== transition.toStatus;
}
```

## Resultados e Métricas

- **-68% no tempo médio de triagem** ao eliminar redigitação entre planilhas e e-mails.
- **100% de rastreabilidade** das aprovações e alterações de status por período.
- **Zero regressões em produção** sustentadas por testes automatizados de regras de domínio e contratos HTTP.
