---
slug: pipeline-previsao-demanda-dados
title: Pipeline Analítico de Previsão de Demanda
summary: Pipeline reproduzível em Python, Polars e SQL para limpeza de séries históricas, detecção de anomalias e previsão semanal de demanda operacional.
areas: [dados]
tags: [Python, Polars, SQL, Scikit-learn, Séries Temporais, ETL]
projectDate: 2026-06
featured: true
status: published
publishedAt: 2026-06-10T12:00:00.000Z
updatedAt: 2026-06-10T12:00:00.000Z
repoUrl: https://github.com/christian-s-barbosa
coverImage: /images/projects/dados-forecast.svg
coverAlt: Gráfico esquemático de série temporal e métricas do pipeline de previsão de demanda
---

## Contexto e Problema

Decisões de dimensionamento semanal eram baseadas em médias simples do mês anterior, desconsiderando sazonalidade, feriados e picos atípicos. O resultado era excesso de capacidade em semanas calmas e fila acumulada em semanas de pico.

Além da acurácia, havia uma restrição clara: os dados chegavam com falhas de preenchimento e precisavam de validação automática antes de alimentar qualquer modelo.

## Solução Adotada

Foi desenhado um pipeline modular em etapas idempotentes com validação de schema e backtesting temporal rigoroso:

1. **Ingestão e saneamento com Polars:** detecção automática de datas ausentes, duplicidades e outliers extremos.
2. **Engenharia de atributos temporais:** lags semanais, médias móveis exponenciais e calendário de eventos.
3. **Validação rolling-window:** comparação justa contra baseline sazonal usando MAPE e RMSE em janelas futuras reais.

```python
import polars as pl

def build_weekly_features(df: pl.DataFrame) -> pl.DataFrame:
    return (
        df.sort("week_start")
        .with_columns(
            pl.col("demand").shift(1).alias("lag_1w"),
            pl.col("demand").rolling_mean(window_size=4).alias("rolling_mean_4w"),
        )
        .drop_nulls()
    )
```

## Resultados e Métricas

- **MAPE médio de 6,4%** no backtesting fora da amostra (redução expressiva frente ao baseline de média simples).
- **Execução completa do ETL em menos de 15 segundos** com Polars sobre histórico multianual.
- **Relatórios automáticos de qualidade de dados** bloqueando entradas corrompidas antes da publicação.
