import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FileCvRepository } from '@/infrastructure/content/fileCvRepository';
import {
  FileProjectRepository,
  parseProjectMarkdownFile,
} from '@/infrastructure/content/fileProjectRepository';

describe('FileProjectRepository e FileCvRepository (conteúdo estático GitHub Pages)', () => {
  it('carrega os 3 projetos reais de src/data/projects/ ordenados do mais recente ao mais antigo', async () => {
    const repo = new FileProjectRepository({
      projectsDir: path.resolve(process.cwd(), 'src', 'data', 'projects'),
      publicDir: path.resolve(process.cwd(), 'public'),
      basePath: '/Portfolio',
    });

    const published = await repo.listSummariesByStatus('published');
    expect(published).toHaveLength(3);
    expect(published.map((p) => p.slug)).toEqual([
      'portal-operacoes-fullstack',
      'pipeline-previsao-demanda-dados',
      'orquestrador-rpa-conciliacao',
    ]);
    expect(published[0]?.coverImage?.url).toBe('/Portfolio/images/projects/fullstack-portal.svg');

    const full = await repo.findBySlug('portal-operacoes-fullstack');
    expect(full?.contextProblem.length).toBeGreaterThan(20);
    expect(full?.solution).toContain('```ts');
    expect(full?.resultsMetrics).toContain('-68%');
  });

  it('parseia frontmatter com arrays inline/multilinha e isola rascunhos (draft)', async () => {
    const sample = `---
slug: projeto-rascunho
title: Projeto Privado
summary: Resumo de teste
areas:
  - rpa
tags: [Python, Playwright]
featured: false
status: draft
---

## Contexto e Problema
Contexto teste.

## Solução Adotada
Solução teste.

## Resultados e Métricas
Resultados teste.
`;
    const parsed = parseProjectMarkdownFile(sample, 'rascunho.md', {
      basePath: '/Portfolio',
      publicDir: path.resolve(process.cwd(), 'public'),
    });
    expect(parsed.status).toBe('draft');
    expect(parsed.areas).toEqual(['rpa']);
    expect(parsed.tags).toEqual(['Python', 'Playwright']);
    expect(parsed.contextProblem).toBe('Contexto teste.');
    expect(parsed.solution).toBe('Solução teste.');
    expect(parsed.resultsMetrics).toBe('Resultados teste.');
  });

  it('FileCvRepository retorna null quando public/cv.pdf não existe e detecta tamanho real quando existe', async () => {
    const tempDir = mkdtempSync(path.join(tmpdir(), 'portfolio-cv-test-'));
    try {
      const repo = new FileCvRepository({
        publicDir: tempDir,
        basePath: '/Portfolio',
      });

      await expect(repo.getCurrent()).resolves.toBeNull();

      writeFileSync(path.join(tempDir, 'cv.pdf'), '%PDF-1.7\nconteudo-mock', 'utf8');
      const cv = await repo.getCurrent();
      expect(cv).not.toBeNull();
      expect(cv?.url).toBe('/Portfolio/cv.pdf');
      expect(cv?.fileName).toBe('cv.pdf');
      expect(cv?.sizeBytes).toBeGreaterThan(0);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
