import { describe, expect, it } from 'vitest';
import {
  generateUniqueSuggestion,
  isValidSlug,
  normalizeSlug,
  SLUG_FALLBACK,
  SLUG_MAX_LENGTH,
} from '@/domain/project/slug';

describe('domain/project/slug.ts', () => {
  it('normaliza acentos NFD, espaços, maiúsculas e caracteres especiais', () => {
    expect(normalizeSlug('Automação RPA — Conciliação Bancária (2026)!')).toBe(
      'automacao-rpa-conciliacao-bancaria-2026',
    );
    expect(normalizeSlug('  ---API   Full-Stack & Dados---  ')).toBe('api-full-stack-dados');
  });

  it('aplica fallback determinístico "projeto" quando resultado tem menos de 2 caracteres', () => {
    expect(normalizeSlug('!!! @@@ ###')).toBe(SLUG_FALLBACK);
    expect(normalizeSlug('a')).toBe(SLUG_FALLBACK);
    expect(normalizeSlug('')).toBe(SLUG_FALLBACK);
  });

  it('trunca em 80 caracteres sem deixar hífen no final', () => {
    const longTitle = `${'palavra-'.repeat(15)}final`;
    const result = normalizeSlug(longTitle);
    expect(result.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(result.endsWith('-')).toBe(false);
    expect(isValidSlug(result)).toBe(true);
  });

  it('gera sugestão de conflito 409 sempre com length <= 80 e formato válido', () => {
    const base80 = 'a'.repeat(80);
    const s2 = generateUniqueSuggestion(base80, 2);
    const s100 = generateUniqueSuggestion(base80, 100);

    expect(s2).toBe(`${'a'.repeat(78)}-2`);
    expect(s2.length).toBe(80);
    expect(isValidSlug(s2)).toBe(true);

    expect(s100).toBe(`${'a'.repeat(76)}-100`);
    expect(s100.length).toBe(80);
    expect(isValidSlug(s100)).toBe(true);

    expect(generateUniqueSuggestion('meu-projeto', 1)).toBe('meu-projeto-2');
    expect(generateUniqueSuggestion('meu-projeto', 1e21)).toBe('meu-projeto-2');
  });

  it('valida corretamente formato de slug', () => {
    expect(isValidSlug('ab')).toBe(true);
    expect(isValidSlug('projeto-rpa-2026')).toBe(true);
    expect(isValidSlug('a')).toBe(false);
    expect(isValidSlug('Projeto-Maiusculo')).toBe(false);
    expect(isValidSlug('duplo--hifen')).toBe(false);
    expect(isValidSlug('-inicio')).toBe(false);
    expect(isValidSlug('fim-')).toBe(false);
    expect(isValidSlug('a'.repeat(81))).toBe(false);
  });
});
