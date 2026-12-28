import { describe, expect, it } from 'vitest';
import { STATIC_PROFILE_CONTENT } from '@/domain/content/profileContent';
import { DEFAULT_CV_FILENAME, sanitizeCvFileName } from '@/domain/cv/cvTypes';
import {
  buildBreadcrumbJsonLd,
  buildCreativeWorkJsonLd,
  buildPersonJsonLd,
} from '@/domain/seo/seoTypes';

describe('domain CV, profile e SEO', () => {
  it('sanitizeCvFileName remove path traversal/caracteres perigosos e aplica fallback curriculo.pdf', () => {
    expect(sanitizeCvFileName('../../CV Christian (2026).PDF')).toBe('CV-Christian-2026.pdf');
    expect(sanitizeCvFileName('C:\\Users\\admin\\meu currículo.pdf')).toBe('meu-curriculo.pdf');
    expect(sanitizeCvFileName(`a${'.'.repeat(120)}b.pdf`)).toBe('a.b.pdf');
    expect(sanitizeCvFileName('...')).toBe(DEFAULT_CV_FILENAME);
    expect(sanitizeCvFileName(undefined)).toBe(DEFAULT_CV_FILENAME);
  });

  it('expõe STATIC_PROFILE_CONTENT nas 3 frentes sem WhatsApp e gera JSON-LD canônico', () => {
    expect(STATIC_PROFILE_CONTENT.skillGroups.map((g) => g.area)).toEqual([
      'fullstack',
      'dados',
      'rpa',
    ]);
    expect(Object.keys(STATIC_PROFILE_CONTENT.channels).sort()).toEqual([
      'email',
      'githubUrl',
      'linkedinUrl',
    ]);

    const person = buildPersonJsonLd(
      'https://christian-s-barbosa.github.io/Portfolio/',
      STATIC_PROFILE_CONTENT,
    );
    expect(person['@type']).toBe('Person');
    expect(person.url).toBe('https://christian-s-barbosa.github.io/Portfolio/');

    const work = buildCreativeWorkJsonLd('https://christian-s-barbosa.github.io/Portfolio', {
      title: 'Pipeline ETL',
      summary: 'Resumo ETL',
      slug: 'pipeline-etl',
      tags: ['Python', 'SQL'],
      publishedAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-05-02T00:00:00.000Z',
    });
    expect(work.url).toBe(
      'https://christian-s-barbosa.github.io/Portfolio/projetos/pipeline-etl',
    );
    expect(work.inLanguage).toBe('pt-BR');

    const crumbs = buildBreadcrumbJsonLd('https://christian-s-barbosa.github.io/Portfolio/', [
      { name: 'Início', path: '/' },
      { name: 'Projetos', path: '/projetos' },
    ]);
    expect(crumbs.itemListElement[1]).toEqual({
      '@type': 'ListItem',
      position: 2,
      name: 'Projetos',
      item: 'https://christian-s-barbosa.github.io/Portfolio/projetos',
    });
  });
});
