export const PROJECT_AREAS = ['fullstack', 'dados', 'rpa'] as const;
export type ProjectArea = (typeof PROJECT_AREAS)[number];

export const PROJECT_STATUSES = ['draft', 'published'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

export const MAX_PROJECT_GALLERY_ITEMS = 5;
export const MAX_PROJECT_TAGS = 15;
export const MAX_IMAGE_BYTES = 2_097_152; // 2 MB

export type StaticImageMime = AllowedImageMime | 'image/svg+xml';

export interface ImageAsset {
  readonly key: string;
  readonly url: string;
  readonly alt: string;
  readonly mimeType: StaticImageMime;
  readonly sizeBytes: number;
}

export type ProjectMediaInput =
  | { readonly kind: 'existing'; readonly key: string; readonly alt: string }
  | { readonly kind: 'staged'; readonly uploadId: string; readonly alt: string };

export interface ProjectSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly areas: readonly ProjectArea[];
  readonly tags: readonly string[];
  readonly coverImage?: ImageAsset;
  readonly projectDate?: string;
  readonly featured: boolean;
  readonly status: ProjectStatus;
  readonly publishedAt?: string;
  readonly updatedAt: string;
}

export interface Project extends ProjectSummary {
  readonly contextProblem: string;
  readonly solution: string;
  readonly resultsMetrics: string;
  readonly gallery: readonly ImageAsset[];
  readonly repoUrl?: string;
  readonly demoUrl?: string;
  readonly createdAt: string;
}

export interface RenderedCaseStudyHtml {
  readonly contextProblemHtml: string;
  readonly solutionHtml: string;
  readonly resultsMetricsHtml: string;
}
