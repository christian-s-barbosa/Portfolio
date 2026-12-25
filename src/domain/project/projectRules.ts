import { AppError } from '@/domain/errors/appError';
import {
  parseProjectAreaQuery,
  type ProjectAreaFilter,
} from '@/domain/project/projectSchemas';
import {
  MAX_PROJECT_GALLERY_ITEMS,
  type Project,
  type ProjectArea,
  type ProjectMediaInput,
  type ProjectStatus,
  type ProjectSummary,
} from '@/domain/project/projectTypes';
import { isValidSlug } from '@/domain/project/slug';

export interface ProjectSaveCandidate {
  readonly title?: string | undefined;
  readonly slug?: string | undefined;
  readonly summary?: string | undefined;
  readonly areas?: readonly ProjectArea[] | undefined;
  readonly tags?: readonly string[] | undefined;
  readonly contextProblem?: string | undefined;
  readonly solution?: string | undefined;
  readonly resultsMetrics?: string | undefined;
  readonly coverImage?: ProjectMediaInput | null | undefined;
  readonly gallery?: readonly ProjectMediaInput[] | undefined;
  readonly status?: ProjectStatus | undefined;
}

export interface DuplicateMediaCheck {
  readonly duplicateUploadIds: readonly string[];
  readonly duplicateExistingKeys: readonly string[];
}

export function detectDuplicateMediaReferences(
  coverImage: ProjectMediaInput | null | undefined,
  gallery: readonly ProjectMediaInput[],
): DuplicateMediaCheck {
  const seenUploadIds = new Set<string>();
  const duplicateUploadIds = new Set<string>();
  const seenExistingKeys = new Set<string>();
  const duplicateExistingKeys = new Set<string>();

  const allItems: ProjectMediaInput[] = [];
  if (coverImage !== null && coverImage !== undefined) {
    allItems.push(coverImage);
  }
  allItems.push(...gallery);

  for (const item of allItems) {
    if (item.kind === 'staged') {
      const normalizedUploadId = item.uploadId.trim().toLowerCase();
      if (seenUploadIds.has(normalizedUploadId)) {
        duplicateUploadIds.add(normalizedUploadId);
      } else {
        seenUploadIds.add(normalizedUploadId);
      }
    } else {
      const normalizedKey = item.key.trim();
      if (seenExistingKeys.has(normalizedKey)) {
        duplicateExistingKeys.add(normalizedKey);
      } else {
        seenExistingKeys.add(normalizedKey);
      }
    }
  }

  return {
    duplicateUploadIds: [...duplicateUploadIds],
    duplicateExistingKeys: [...duplicateExistingKeys],
  };
}

function addFieldError(
  errors: Record<string, string[]>,
  field: string,
  message: string,
): void {
  const existing = errors[field];
  if (existing === undefined) {
    errors[field] = [message];
  } else {
    existing.push(message);
  }
}

function hasValidPublishedAlt(alt: string): boolean {
  const trimmed = alt.trim();
  return trimmed.length >= 3 && trimmed.length <= 200;
}

/**
 * Valida regras de negócio (RB-04, RB-07, RB-11, EX-06, EX-07, Cenários 11.1–11.4)
 * combinando o payload recebido (criação ou PATCH parcial) com o projeto atual, se existir.
 * Lança `AppError('VALIDATION_ERROR')` com `fieldErrors` detalhados em caso de violação.
 */
export function validateProjectForSave(
  input: ProjectSaveCandidate,
  current?: Project,
): void {
  const fieldErrors: Record<string, string[]> = {};

  const effectiveStatus: ProjectStatus = input.status ?? current?.status ?? 'draft';
  const effectiveTitle = (input.title ?? current?.title ?? '').trim();
  const effectiveSlug = input.slug ?? current?.slug;
  const effectiveSummary = (input.summary ?? current?.summary ?? '').trim();
  const effectiveAreas = input.areas ?? current?.areas ?? [];
  const effectiveTags = input.tags ?? current?.tags ?? [];
  const effectiveContext = (input.contextProblem ?? current?.contextProblem ?? '').trim();
  const effectiveSolution = (input.solution ?? current?.solution ?? '').trim();
  const effectiveResults = (input.resultsMetrics ?? current?.resultsMetrics ?? '').trim();

  // Resolução de coverImage em PATCH parcial:
  // - undefined -> preserva capa atual
  // - null -> remoção explícita da capa
  // - objeto -> nova/atualizada
  const effectiveCover: ProjectMediaInput | null =
    input.coverImage === undefined
      ? current?.coverImage !== undefined
        ? {
            kind: 'existing',
            key: current.coverImage.key,
            alt: current.coverImage.alt,
          }
        : null
      : input.coverImage;

  const effectiveGallery: readonly ProjectMediaInput[] =
    input.gallery !== undefined
      ? input.gallery
      : current !== undefined
        ? current.gallery.map((item) => ({
            kind: 'existing' as const,
            key: item.key,
            alt: item.alt,
          }))
        : [];

  // Regras comuns a draft e published
  if (effectiveTitle.length === 0 || effectiveTitle.length > 140) {
    addFieldError(fieldErrors, 'title', 'Título é obrigatório (1 a 140 caracteres).');
  }

  if (effectiveSlug !== undefined && !isValidSlug(effectiveSlug)) {
    addFieldError(
      fieldErrors,
      'slug',
      'Slug inválido: use apenas letras minúsculas, números e hífens (2 a 80 caracteres).',
    );
  } else if (effectiveStatus === 'published' && effectiveSlug === undefined) {
    addFieldError(fieldErrors, 'slug', 'Slug válido é obrigatório para publicar.');
  }

  if (effectiveStatus === 'draft') {
    if (effectiveCover !== null && effectiveCover.alt.trim().length > 200) {
      addFieldError(
        fieldErrors,
        'coverImage.alt',
        'Texto alternativo da imagem de capa deve ter no máximo 200 caracteres.',
      );
    }

    effectiveGallery.forEach((item, index) => {
      if (item.alt.trim().length > 200) {
        addFieldError(
          fieldErrors,
          `gallery.${index}.alt`,
          `Texto alternativo da imagem ${index + 1} da galeria deve ter no máximo 200 caracteres.`,
        );
      }
    });
  }

  if (effectiveGallery.length > MAX_PROJECT_GALLERY_ITEMS) {
    addFieldError(
      fieldErrors,
      'gallery',
      `A galeria suporta no máximo ${MAX_PROJECT_GALLERY_ITEMS} imagens.`,
    );
  }

  const duplicates = detectDuplicateMediaReferences(effectiveCover, effectiveGallery);
  if (duplicates.duplicateUploadIds.length > 0) {
    addFieldError(
      fieldErrors,
      'gallery',
      'Não é permitido reutilizar o mesmo uploadId entre capa e galeria.',
    );
  }
  if (duplicates.duplicateExistingKeys.length > 0) {
    addFieldError(
      fieldErrors,
      'gallery',
      'Não é permitido referenciar a mesma mídia existente mais de uma vez.',
    );
  }

  // Regras adicionais obrigatórias para publicação (RB-04, RB-07, RB-11, Cenários 11.2–11.4)
  if (effectiveStatus === 'published') {
    if (effectiveSummary.length === 0) {
      addFieldError(fieldErrors, 'summary', 'Resumo é obrigatório para publicar.');
    }

    if (effectiveAreas.length === 0) {
      addFieldError(
        fieldErrors,
        'areas',
        'Selecione pelo menos uma área (Full-Stack, Ciência de Dados ou RPA).',
      );
    }

    if (effectiveTags.length === 0) {
      addFieldError(
        fieldErrors,
        'tags',
        'Informe pelo menos uma tecnologia/tag para publicar.',
      );
    }

    if (effectiveContext.length === 0) {
      addFieldError(
        fieldErrors,
        'contextProblem',
        'Contexto e problema é obrigatório para publicar.',
      );
    }

    if (effectiveSolution.length === 0) {
      addFieldError(fieldErrors, 'solution', 'Solução adotada é obrigatória para publicar.');
    }

    if (effectiveResults.length === 0) {
      addFieldError(
        fieldErrors,
        'resultsMetrics',
        'Resultados e métricas é obrigatório para publicar.',
      );
    }

    if (effectiveCover === null) {
      addFieldError(
        fieldErrors,
        'coverImage',
        'Imagem de capa é obrigatória em projetos publicados (remova apenas convertendo para rascunho ou substituindo).',
      );
    } else if (!hasValidPublishedAlt(effectiveCover.alt)) {
      addFieldError(
        fieldErrors,
        'coverImage.alt',
        'Texto alternativo da imagem de capa é obrigatório para publicar (3 a 200 caracteres).',
      );
    }

    effectiveGallery.forEach((item, index) => {
      if (!hasValidPublishedAlt(item.alt)) {
        addFieldError(
          fieldErrors,
          `gallery.${index}.alt`,
          `Texto alternativo obrigatório na imagem ${index + 1} da galeria (3 a 200 caracteres).`,
        );
      }
    });
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError(
      'VALIDATION_ERROR',
      effectiveStatus === 'published'
        ? 'Preencha todos os campos obrigatórios para publicar o projeto.'
        : 'Dados inválidos para salvar o rascunho.',
      { fieldErrors },
    );
  }
}

/**
 * Calcula a Sort Key determinística do GSI1 no DynamoDB:
 * `<effectiveMonth>#<publishedAtIso>#<id>` onde `effectiveMonth = projectDate ?? publishedAtIso.slice(0, 7)`.
 */
export function computePublishedGsi1Sk(
  project: Pick<ProjectSummary, 'id' | 'projectDate' | 'publishedAt'>,
): string {
  if (project.publishedAt === undefined || project.publishedAt.length < 7) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Projeto publicado exige publishedAt ISO-8601 válido para indexação.',
    );
  }
  const hasExplicitDate =
    project.projectDate !== undefined && project.projectDate.trim().length > 0;
  const effectiveMonth = hasExplicitDate
    ? project.projectDate!.trim()
    : project.publishedAt.slice(0, 7);
  return `${effectiveMonth}#${project.publishedAt}#${project.id}`;
}

export function sortPublishedProjects<T extends ProjectSummary>(
  projects: readonly T[],
): readonly T[] {
  return [...projects]
    .filter(
      (p) =>
        p.status === 'published' &&
        p.publishedAt !== undefined &&
        p.publishedAt.length >= 7,
    )
    .sort((a, b) => {
      const skA = computePublishedGsi1Sk(a);
      const skB = computePublishedGsi1Sk(b);
      if (skA === skB) {
        return 0;
      }
      return skA < skB ? 1 : -1;
    });
}

/**
 * Seleção da vitrine da Home (RB-08):
 * - Retorna de 1 a 3 projetos marcados como `featured` (sem completar com não destacados);
 * - Somente quando houver 0 destacados faz fallback para até 3 projetos publicados mais recentes.
 */
export function selectHomeProjects<T extends ProjectSummary>(
  published: readonly T[],
): readonly T[] {
  const ordered = sortPublishedProjects(published);
  const featured = ordered.filter((project) => project.featured);
  if (featured.length > 0) {
    return featured.slice(0, 3);
  }
  return ordered.slice(0, 3);
}

/**
 * Filtra projetos publicados por área com fallback seguro para `'all'` em valores inválidos (Cenário 4.5).
 */
export function filterProjectsByArea<T extends ProjectSummary>(
  published: readonly T[],
  rawArea?: string | null,
): { readonly activeArea: ProjectAreaFilter; readonly projects: readonly T[] } {
  const activeArea = parseProjectAreaQuery(rawArea);
  const ordered = sortPublishedProjects(published);

  if (activeArea === 'all') {
    return { activeArea, projects: ordered };
  }

  return {
    activeArea,
    projects: ordered.filter((project) => project.areas.includes(activeArea)),
  };
}
