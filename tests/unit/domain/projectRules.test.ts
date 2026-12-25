import { describe, expect, it } from 'vitest';
import { AppError } from '@/domain/errors/appError';
import {
  computePublishedGsi1Sk,
  filterProjectsByArea,
  selectHomeProjects,
  validateProjectForSave,
} from '@/domain/project/projectRules';
import {
  createProjectSchema,
  projectAreaQuerySchema,
  updateProjectSchema,
} from '@/domain/project/projectSchemas';
import type { Project, ProjectSummary } from '@/domain/project/projectTypes';

const UUID_1 = '11111111-2222-4333-8444-555555555551';
const UUID_2 = '11111111-2222-4333-8444-555555555552';

function makePublishedProject(overrides: Partial<Project> = {}): Project {
  return {
    id: '01J00000000000000000000001',
    slug: 'projeto-exemplo',
    title: 'Projeto Exemplo',
    summary: 'Resumo completo do estudo de caso.',
    areas: ['fullstack'],
    tags: ['TypeScript', 'Astro'],
    contextProblem: 'Contexto detalhado do problema.',
    solution: 'Solução arquitetural adotada.',
    resultsMetrics: 'Redução de 40% no tempo de resposta.',
    coverImage: {
      key: 'projects/p1/cover.webp',
      url: 'https://media.example.com/projects/p1/cover.webp',
      alt: 'Interface principal do sistema web',
      mimeType: 'image/webp',
      sizeBytes: 120_000,
    },
    gallery: [],
    featured: false,
    status: 'published',
    publishedAt: '2026-06-15T10:00:00.000Z',
    createdAt: '2026-06-01T10:00:00.000Z',
    updatedAt: '2026-06-15T10:00:00.000Z',
    ...overrides,
  };
}

describe('domain/project/projectRules.ts e projectSchemas.ts', () => {
  it('permite salvar rascunho apenas com título e alt vazio (RB-11 / EX-07)', () => {
    const parsed = createProjectSchema.parse({
      title: 'Rascunho inicial',
      status: 'draft',
      coverImage: { kind: 'staged', uploadId: UUID_1, alt: '' },
    });

    expect(() => validateProjectForSave(parsed)).not.toThrow();
  });

  it('bloqueia publicação sem campos essenciais, sem capa ou com alt < 3 chars (RB-04 / RB-07)', () => {
    try {
      validateProjectForSave({
        title: 'Projeto incompleto',
        slug: 'projeto-incompleto',
        status: 'published',
        summary: '',
        areas: [],
        tags: [],
        contextProblem: '',
        solution: '',
        resultsMetrics: '',
        coverImage: null,
        gallery: [{ kind: 'staged', uploadId: UUID_1, alt: 'ok' }],
      });
      expect.fail('Deveria lançar AppError VALIDATION_ERROR');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppError);
      const appErr = error as AppError;
      expect(appErr.code).toBe('VALIDATION_ERROR');
      expect(appErr.statusCode).toBe(422);
      expect(appErr.fieldErrors).toHaveProperty('summary');
      expect(appErr.fieldErrors).toHaveProperty('areas');
      expect(appErr.fieldErrors).toHaveProperty('tags');
      expect(appErr.fieldErrors).toHaveProperty('contextProblem');
      expect(appErr.fieldErrors).toHaveProperty('solution');
      expect(appErr.fieldErrors).toHaveProperty('resultsMetrics');
      expect(appErr.fieldErrors).toHaveProperty('coverImage');
      expect(appErr.fieldErrors).toHaveProperty('gallery.0.alt');
    }
  });

  it('bloqueia remoção de capa em projeto publicado (Cenário 11.4), mas permite ao converter para rascunho', () => {
    const current = makePublishedProject();

    expect(() =>
      validateProjectForSave({ coverImage: null }, current),
    ).toThrow(/campos obrigatórios/i);

    expect(() =>
      validateProjectForSave({ status: 'draft', coverImage: null }, current),
    ).not.toThrow();
  });

  it('suporta PATCH parcial preservando capa/galeria quando undefined (troca rápida de status)', () => {
    const current = makePublishedProject({ status: 'draft' });
    const patch = updateProjectSchema.parse({ status: 'published' });

    expect(() => validateProjectForSave(patch, current)).not.toThrow();
  });

  it('rejeita uploadId (inclusive caixa mista) ou chave existing duplicados entre capa e galeria', () => {
    const uuidLower = '550e8400-e29b-41d4-a716-446655440000';
    const uuidUpper = '550E8400-E29B-41D4-A716-446655440000';

    expect(() =>
      validateProjectForSave({
        title: 'Duplicado staged',
        status: 'draft',
        coverImage: { kind: 'staged', uploadId: uuidLower, alt: 'Capa' },
        gallery: [{ kind: 'staged', uploadId: uuidUpper, alt: 'Galeria' }],
      }),
    ).toThrow(AppError);

    expect(() =>
      validateProjectForSave({
        title: 'Alt gigante em rascunho',
        status: 'draft',
        coverImage: { kind: 'staged', uploadId: UUID_1, alt: 'x'.repeat(201) },
      }),
    ).toThrow(AppError);

    expect(() =>
      validateProjectForSave({
        title: 'Duplicado existing',
        status: 'draft',
        coverImage: { kind: 'existing', key: 'projects/1/a.webp', alt: 'Capa' },
        gallery: [
          { kind: 'staged', uploadId: UUID_2, alt: 'Outra' },
          { kind: 'existing', key: 'projects/1/a.webp', alt: 'Repetida' },
        ],
      }),
    ).toThrow(AppError);
  });

  it('rejeita galeria com mais de 5 imagens e URLs sem HTTPS no schema', () => {
    const gallery6 = Array.from({ length: 6 }, (_, i) => ({
      kind: 'existing' as const,
      key: `projects/1/img-${i}.webp`,
      alt: `Imagem ${i}`,
    }));
    expect(createProjectSchema.safeParse({ title: 'X', gallery: gallery6 }).success).toBe(false);
    expect(
      createProjectSchema.safeParse({ title: 'X', repoUrl: 'http://github.com/a/b' }).success,
    ).toBe(false);
    expect(
      createProjectSchema.safeParse({ title: 'X', projectDate: '2026-13' }).success,
    ).toBe(false);
  });

  it('calcula GSI1SK com projectDate ou fallback para publishedAt.slice(0, 7)', () => {
    const withDate = makePublishedProject({
      id: '01A',
      projectDate: '2025-11',
      publishedAt: '2026-01-10T12:00:00.000Z',
    });
    expect(computePublishedGsi1Sk(withDate)).toBe('2025-11#2026-01-10T12:00:00.000Z#01A');

    const withoutDate = makePublishedProject({
      id: '01B',
      publishedAt: '2026-04-20T08:00:00.000Z',
    });
    expect(computePublishedGsi1Sk(withoutDate)).toBe('2026-04#2026-04-20T08:00:00.000Z#01B');
  });

  it('selectHomeProjects retorna de 1 a 3 destacados sem completar com não destacados e usa fallback com 0 destacados (RB-08)', () => {
    const p1: ProjectSummary = makePublishedProject({
      id: '01A',
      slug: 'p1',
      projectDate: '2026-01',
      publishedAt: '2026-01-10T00:00:00.000Z',
      featured: false,
    });
    const p2: ProjectSummary = makePublishedProject({
      id: '01B',
      slug: 'p2',
      projectDate: '2026-03',
      publishedAt: '2026-03-10T00:00:00.000Z',
      featured: true,
    });
    const p3: ProjectSummary = makePublishedProject({
      id: '01C',
      slug: 'p3',
      projectDate: '2026-05',
      publishedAt: '2026-05-10T00:00:00.000Z',
      featured: false,
    });
    const p4: ProjectSummary = makePublishedProject({
      id: '01D',
      slug: 'p4',
      projectDate: '2026-04',
      publishedAt: '2026-04-10T00:00:00.000Z',
      featured: false,
    });

    // Com 1 destacado: retorna apenas esse 1 (NÃO completa com p3/p4)
    expect(selectHomeProjects([p1, p2, p3, p4]).map((p) => p.id)).toEqual(['01B']);

    // Com 0 destacados: fallback para até 3 publicados mais recentes em ordem determinística
    expect(selectHomeProjects([p1, p3, p4, { ...p2, featured: false }]).map((p) => p.id)).toEqual([
      '01C',
      '01D',
      '01B',
    ]);

    // Com 4 destacados: limita aos 3 mais recentes
    const fourFeatured = [p1, p2, p3, p4].map((p) => ({ ...p, featured: true }));
    expect(selectHomeProjects(fourFeatured).map((p) => p.id)).toEqual(['01C', '01D', '01B']);
  });

  it('filterProjectsByArea aplica filtro e cai em "all" para valor inválido (Cenário 4.5)', () => {
    const fs = makePublishedProject({ id: '01', areas: ['fullstack'] });
    const ds = makePublishedProject({ id: '02', areas: ['dados'] });
    const rpa = makePublishedProject({ id: '03', areas: ['rpa', 'fullstack'] });
    const draft = makePublishedProject({ id: '04', status: 'draft', areas: ['dados'] });

    const onlyRpa = filterProjectsByArea([fs, ds, rpa, draft], 'rpa');
    expect(onlyRpa.activeArea).toBe('rpa');
    expect(onlyRpa.projects.map((p) => p.id)).toEqual(['03']);

    const invalid = filterProjectsByArea([fs, ds, rpa, draft], 'blockchain');
    expect(invalid.activeArea).toBe('all');
    expect(invalid.projects.map((p) => p.id)).toHaveLength(3);

    expect(projectAreaQuerySchema.parse('DADOS')).toBe('dados');
    expect(projectAreaQuerySchema.parse('invalido')).toBe('all');
    expect(projectAreaQuerySchema.parse(undefined)).toBe('all');
  });
});
