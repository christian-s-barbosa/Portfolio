import { z } from 'zod';
import {
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_BYTES,
  MAX_PROJECT_GALLERY_ITEMS,
  MAX_PROJECT_TAGS,
  PROJECT_AREAS,
  PROJECT_STATUSES,
  type ProjectArea,
} from '@/domain/project/projectTypes';
import { SLUG_MAX_LENGTH, SLUG_MIN_LENGTH, SLUG_PATTERN } from '@/domain/project/slug';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PROJECT_DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const MAX_EXTERNAL_URL_LENGTH = 2048;

function isSafeHttpsUrl(val: string): boolean {
  // eslint-disable-next-line no-control-regex
  if (val.length > MAX_EXTERNAL_URL_LENGTH || /[\u0000-\u001f\u007f]/.test(val)) {
    return false;
  }
  if (!/^https:\/\//i.test(val)) {
    return false;
  }
  try {
    return new URL(val).protocol === 'https:';
  } catch {
    return false;
  }
}

const httpsCreateOptionalUrlSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === null || val === undefined) {
      return undefined;
    }
    const trimmed = val.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  })
  .refine((val) => val === undefined || isSafeHttpsUrl(val), {
    message: 'A URL externa deve usar https:// e ter no máximo 2048 caracteres.',
  });

const httpsPatchOptionalUrlSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) {
      return undefined;
    }
    if (val === null) {
      return null;
    }
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((val) => val === undefined || val === null || isSafeHttpsUrl(val), {
    message: 'A URL externa deve usar https:// e ter no máximo 2048 caracteres.',
  });

const createOptionalProjectDateSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === null || val === undefined) {
      return undefined;
    }
    const trimmed = val.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  })
  .refine((val) => val === undefined || PROJECT_DATE_REGEX.test(val), {
    message: 'Data do projeto deve seguir o formato YYYY-MM (mês 01 a 12).',
  });

const patchOptionalProjectDateSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) {
      return undefined;
    }
    if (val === null) {
      return null;
    }
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((val) => val === undefined || val === null || PROJECT_DATE_REGEX.test(val), {
    message: 'Data do projeto deve seguir o formato YYYY-MM (mês 01 a 12).',
  });

export const projectAreaSchema = z.enum(PROJECT_AREAS);
export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export const slugSchema = z
  .string()
  .trim()
  .min(SLUG_MIN_LENGTH, `Slug deve ter pelo menos ${SLUG_MIN_LENGTH} caracteres.`)
  .max(SLUG_MAX_LENGTH, `Slug deve ter no máximo ${SLUG_MAX_LENGTH} caracteres.`)
  .regex(
    SLUG_PATTERN,
    'Slug deve conter apenas letras minúsculas, números e hífens simples.',
  );

export const imageAssetSchema = z.object({
  key: z.string().trim().min(1).max(256),
  url: z
    .string()
    .trim()
    .max(MAX_EXTERNAL_URL_LENGTH)
    .pipe(z.url())
    .refine((val) => new URL(val).protocol === 'https:', {
      message: 'URL de imagem deve usar https://.',
    }),
  alt: z.string().trim().max(200),
  mimeType: z.enum(ALLOWED_IMAGE_MIMES),
  sizeBytes: z.number().int().min(1).max(MAX_IMAGE_BYTES),
});

export const projectMediaInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('existing'),
    key: z.string().trim().min(1, 'Chave da mídia existente é obrigatória.').max(256),
    alt: z.string().trim().max(200, 'Texto alternativo deve ter no máximo 200 caracteres.'),
  }),
  z.object({
    kind: z.literal('staged'),
    uploadId: z
      .string()
      .trim()
      .toLowerCase()
      .regex(UUID_V4_REGEX, 'uploadId deve ser um UUIDv4 válido.'),
    alt: z.string().trim().max(200, 'Texto alternativo deve ter no máximo 200 caracteres.'),
  }),
]);

const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Tag não pode ser vazia.')
      .max(40, 'Cada tag deve ter no máximo 40 caracteres.'),
  )
  .max(MAX_PROJECT_TAGS, `Máximo de ${MAX_PROJECT_TAGS} tags por projeto.`)
  .transform((tags) => {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const tag of tags) {
      const lower = tag.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        unique.push(tag);
      }
    }
    return unique;
  });

const areasSchema = z
  .array(projectAreaSchema)
  .transform((areas) => [...new Set(areas)]);

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Título é obrigatório.')
    .max(140, 'Título deve ter no máximo 140 caracteres.'),
  slug: slugSchema.optional(),
  summary: z
    .string()
    .trim()
    .max(320, 'Resumo deve ter no máximo 320 caracteres.')
    .default(''),
  areas: areasSchema.default([]),
  tags: tagsSchema.default([]),
  contextProblem: z
    .string()
    .max(20_000, 'Contexto e problema excede o limite de 20.000 caracteres.')
    .default(''),
  solution: z
    .string()
    .max(30_000, 'Solução excede o limite de 30.000 caracteres.')
    .default(''),
  resultsMetrics: z
    .string()
    .max(15_000, 'Resultados e métricas excede o limite de 15.000 caracteres.')
    .default(''),
  coverImage: projectMediaInputSchema.nullable().optional(),
  gallery: z
    .array(projectMediaInputSchema)
    .max(
      MAX_PROJECT_GALLERY_ITEMS,
      `A galeria suporta no máximo ${MAX_PROJECT_GALLERY_ITEMS} imagens.`,
    )
    .default([]),
  projectDate: createOptionalProjectDateSchema,
  repoUrl: httpsCreateOptionalUrlSchema,
  demoUrl: httpsCreateOptionalUrlSchema,
  featured: z.boolean().default(false),
  status: projectStatusSchema.default('draft'),
});

export const updateProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Título é obrigatório.')
    .max(140, 'Título deve ter no máximo 140 caracteres.')
    .optional(),
  slug: slugSchema.optional(),
  summary: z
    .string()
    .trim()
    .max(320, 'Resumo deve ter no máximo 320 caracteres.')
    .optional(),
  areas: areasSchema.optional(),
  tags: tagsSchema.optional(),
  contextProblem: z
    .string()
    .max(20_000, 'Contexto e problema excede o limite de 20.000 caracteres.')
    .optional(),
  solution: z
    .string()
    .max(30_000, 'Solução excede o limite de 30.000 caracteres.')
    .optional(),
  resultsMetrics: z
    .string()
    .max(15_000, 'Resultados e métricas excede o limite de 15.000 caracteres.')
    .optional(),
  coverImage: projectMediaInputSchema.nullable().optional(),
  gallery: z
    .array(projectMediaInputSchema)
    .max(
      MAX_PROJECT_GALLERY_ITEMS,
      `A galeria suporta no máximo ${MAX_PROJECT_GALLERY_ITEMS} imagens.`,
    )
    .optional(),
  projectDate: patchOptionalProjectDateSchema,
  repoUrl: httpsPatchOptionalUrlSchema,
  demoUrl: httpsPatchOptionalUrlSchema,
  featured: z.boolean().optional(),
  status: projectStatusSchema.optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export type ProjectAreaFilter = 'all' | ProjectArea;

export function parseProjectAreaQuery(rawArea: string | null | undefined): ProjectAreaFilter {
  if (rawArea === null || rawArea === undefined) {
    return 'all';
  }
  const normalized = rawArea.trim().toLowerCase();
  const parsed = projectAreaSchema.safeParse(normalized);
  return parsed.success ? parsed.data : 'all';
}

export const projectAreaQuerySchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val): ProjectAreaFilter => parseProjectAreaQuery(val));
