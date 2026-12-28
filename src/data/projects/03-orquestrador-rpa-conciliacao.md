---
slug: orquestrador-rpa-conciliacao
title: Orquestrador RPA de Conciliação Documental
summary: Automação em Python e Playwright para coleta, validação estruturada e conciliação de documentos com fila idempotente, retentativas e auditoria completa.
areas: [rpa, fullstack]
tags: [Python RPA, Playwright, Automação, Filas, Extração de Documentos, Auditoria]
projectDate: 2026-04
featured: true
status: published
publishedAt: 2026-04-20T12:00:00.000Z
updatedAt: 2026-04-20T12:00:00.000Z
repoUrl: https://github.com/christian-s-barbosa
coverImage: /images/projects/rpa-orquestrador.svg
coverAlt: Fluxo em quatro etapas do orquestrador RPA: coleta Playwright, validação, fila idempotente e auditoria
---

## Contexto e Problema

Uma rotina crítica exigia acessar diariamente múltiplos portais legados sem API pública, baixar comprovantes em PDF, conferir valores manualmente e lançar o fechamento no sistema interno.

Qualquer instabilidade de rede ou mudança sutil de tela interrompia o processo e obrigava a equipe a conferir item por item para evitar lançamentos duplicados.

## Solução Adotada

A automação foi arquitetada como um orquestrador resiliente orientado a estado, em vez de um script monolítico frágil:

- **Coleta controlada via Playwright:** seletores resilientes, timeouts explícitos e captura de evidência em caso de falha.
- **Idempotência por chave de documento:** reexecuções após queda de rede retomam exatamente do ponto pendente sem duplicar registros.
- **Observabilidade estruturada:** resumo diário com total processado, exceções de negócio separadas de falhas técnicas e tempo por lote.

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class ReconciliationTask:
    document_key: str
    expected_cents: int
    extracted_cents: int

    def is_matched(self) -> bool:
        return self.expected_cents == self.extracted_cents
```

## Resultados e Métricas

- **~120 horas/mês economizadas** em tarefas repetitivas de conferência e digitação manual.
- **Zero lançamentos duplicados** graças ao controle de idempotência por chave única.
- **Diagnóstico em minutos** quando um portal externo altera layout ou fica fora do ar.
