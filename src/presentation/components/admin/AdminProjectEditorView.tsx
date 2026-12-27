import { useEffect, useId, useRef, useState, type ChangeEvent, type JSX } from 'react';
import type {
  Project,
  ProjectArea,
  ProjectMediaInput,
  ProjectStatus,
} from '@/domain/project/projectTypes';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';
import { formatAreaLabel } from '@/presentation/http/publicFormatters';

interface EditableMediaItem {
  readonly kind: 'existing' | 'staged';
  readonly keyOrUploadId: string;
  readonly previewSrc: string;
  readonly isObjectUrl: boolean;
  readonly alt: string;
}

export interface AdminProjectEditorViewProps {
  readonly projectId: string | null;
  readonly onDirtyChange: (dirty: boolean) => void;
  readonly onSaved: (project: Project) => void;
  readonly onBack: () => void;
  readonly onSessionExpired: () => void;
}

const ALL_AREAS: readonly ProjectArea[] = ['fullstack', 'dados', 'rpa'];

function parseTagsInput(raw: string): string[] {
  const unique = new Set<string>();
  for (const part of raw.split(',')) {
    const clean = part.trim();
    if (clean.length > 0 && unique.size < 15) {
      unique.add(clean);
    }
  }
  return [...unique];
}

function toMediaInput(item: EditableMediaItem): ProjectMediaInput {
  if (item.kind === 'existing') {
    return { kind: 'existing', key: item.keyOrUploadId, alt: item.alt };
  }
  return { kind: 'staged', uploadId: item.keyOrUploadId, alt: item.alt };
}

export function AdminProjectEditorView({
  projectId,
  onDirtyChange,
  onSaved,
  onBack,
  onSessionExpired,
}: AdminProjectEditorViewProps): JSX.Element {
  const titleId = useId();
  const slugId = useId();
  const dateId = useId();
  const summaryId = useId();
  const tagsId = useId();
  const contextId = useId();
  const solutionId = useId();
  const resultsId = useId();
  const demoId = useId();
  const repoId = useId();
  const coverAltId = useId();
  const galleryAltPrefix = useId();

  const [loading, setLoading] = useState(projectId !== null);
  const [saving, setSaving] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(projectId);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [projectDate, setProjectDate] = useState('');
  const [summary, setSummary] = useState('');
  const [areas, setAreas] = useState<ProjectArea[]>([]);
  const [tagsText, setTagsText] = useState('');
  const [contextProblem, setContextProblem] = useState('');
  const [solution, setSolution] = useState('');
  const [resultsMetrics, setResultsMetrics] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [featured, setFeatured] = useState(false);
  const [cover, setCover] = useState<EditableMediaItem | null>(null);
  const [gallery, setGallery] = useState<EditableMediaItem[]>([]);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadLabel, setUploadLabel] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [suggestedSlug, setSuggestedSlug] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const objectUrlsRef = useRef<Set<string>>(new Set());

  function registerObjectUrl(file: File): string {
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.add(url);
    return url;
  }

  function revokeObjectUrlIfOwned(url: string): void {
    if (objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  }

  useEffect(() => {
    const owned = objectUrlsRef.current;
    return () => {
      for (const url of owned) {
        URL.revokeObjectURL(url);
      }
      owned.clear();
    };
  }, []);

  useEffect(() => {
    setActiveId(projectId);
    if (projectId === null) {
      setLoading(false);
      onDirtyChange(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorBanner(null);

    void adminApiClient
      .getProject(projectId)
      .then(({ project }) => {
        if (cancelled) return;
        setTitle(project.title);
        setSlug(project.slug);
        setProjectDate(project.projectDate ?? '');
        setSummary(project.summary);
        setAreas([...project.areas]);
        setTagsText(project.tags.join(', '));
        setContextProblem(project.contextProblem);
        setSolution(project.solution);
        setResultsMetrics(project.resultsMetrics);
        setDemoUrl(project.demoUrl ?? '');
        setRepoUrl(project.repoUrl ?? '');
        setFeatured(project.featured);
        setCover(
          project.coverImage !== undefined
            ? {
                kind: 'existing',
                keyOrUploadId: project.coverImage.key,
                previewSrc: project.coverImage.url,
                isObjectUrl: false,
                alt: project.coverImage.alt,
              }
            : null,
        );
        setGallery(
          project.gallery.map((img) => ({
            kind: 'existing',
            keyOrUploadId: img.key,
            previewSrc: img.url,
            isObjectUrl: false,
            alt: img.alt,
          })),
        );
        onDirtyChange(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (isAdminApiError(error)) {
          if (error.isSessionExpired) {
            onSessionExpired();
            return;
          }
          setErrorBanner(error.message);
        } else {
          setErrorBanner('Não foi possível carregar os dados do projeto.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [projectId, onDirtyChange, onSessionExpired]);

  function markDirty(): void {
    onDirtyChange(true);
    setSuccessBanner(null);
  }

  function toggleArea(area: ProjectArea): void {
    markDirty();
    setAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area],
    );
  }

  async function handleUploadImage(
    event: ChangeEvent<HTMLInputElement>,
    purpose: 'cover' | 'gallery',
  ): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file === undefined) return;

    if (purpose === 'gallery' && gallery.length >= 5) {
      setErrorBanner('A galeria aceita no máximo 5 imagens por projeto.');
      return;
    }

    setErrorBanner(null);
    setUploadProgress(0);
    setUploadLabel(`Enviando ${file.name}...`);

    try {
      const result = await adminApiClient.uploadTwoStep({
        purpose,
        file,
        onProgress: (pct) => setUploadProgress(pct),
      });

      if (result.kind !== 'project-media') {
        throw new Error('Resposta de upload inesperada.');
      }

      const localPreviewUrl = registerObjectUrl(file);
      const nextItem: EditableMediaItem = {
        kind: 'staged',
        keyOrUploadId: result.uploadId,
        previewSrc: localPreviewUrl,
        isObjectUrl: true,
        alt: '',
      };

      if (purpose === 'cover') {
        if (cover !== null && cover.isObjectUrl) {
          revokeObjectUrlIfOwned(cover.previewSrc);
        }
        setCover(nextItem);
      } else {
        setGallery((prev) => [...prev, nextItem]);
      }

      markDirty();
      setUploadLabel(`Imagem verificada (${result.mimeType}). Preencha o texto alternativo.`);
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          onSessionExpired();
          return;
        }
        setErrorBanner(error.message);
      } else {
        setErrorBanner('Falha ao enviar imagem. Tente novamente.');
      }
      setUploadLabel(null);
    } finally {
      setUploadProgress(null);
    }
  }

  function handleRemoveCover(): void {
    if (cover !== null && cover.isObjectUrl) {
      revokeObjectUrlIfOwned(cover.previewSrc);
    }
    setCover(null);
    markDirty();
  }

  function handleRemoveGalleryItem(index: number): void {
    setGallery((prev) => {
      const target = prev[index];
      if (target !== undefined && target.isObjectUrl) {
        revokeObjectUrlIfOwned(target.previewSrc);
      }
      return prev.filter((_, idx) => idx !== index);
    });
    markDirty();
  }

  async function handleSave(targetStatus: ProjectStatus): Promise<void> {
    if (saving) return;

    setSaving(true);
    setErrorBanner(null);
    setSuggestedSlug(null);
    setFieldErrors({});
    setSuccessBanner(null);

    const trimmedSlug = slug.trim();
    const trimmedDate = projectDate.trim();
    const trimmedDemo = demoUrl.trim();
    const trimmedRepo = repoUrl.trim();

    const payload: Record<string, unknown> = {
      title: title.trim(),
      ...(trimmedSlug.length > 0 ? { slug: trimmedSlug } : {}),
      summary: summary.trim(),
      areas,
      tags: parseTagsInput(tagsText),
      contextProblem,
      solution,
      resultsMetrics,
      coverImage: cover !== null ? toMediaInput(cover) : null,
      gallery: gallery.map(toMediaInput),
      projectDate: trimmedDate.length > 0 ? trimmedDate : null,
      demoUrl: trimmedDemo.length > 0 ? trimmedDemo : null,
      repoUrl: trimmedRepo.length > 0 ? trimmedRepo : null,
      featured,
      status: targetStatus,
    };

    try {
      const { project } =
        activeId === null
          ? await adminApiClient.createProject(payload)
          : await adminApiClient.updateProject(activeId, payload);

      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current.clear();

      setActiveId(project.id);
      setSlug(project.slug);
      setCover(
        project.coverImage !== undefined
          ? {
              kind: 'existing',
              keyOrUploadId: project.coverImage.key,
              previewSrc: project.coverImage.url,
              isObjectUrl: false,
              alt: project.coverImage.alt,
            }
          : null,
      );
      setGallery(
        project.gallery.map((img) => ({
          kind: 'existing',
          keyOrUploadId: img.key,
          previewSrc: img.url,
          isObjectUrl: false,
          alt: img.alt,
        })),
      );
      onDirtyChange(false);
      onSaved(project);
      setSuccessBanner(
        targetStatus === 'published'
          ? 'Projeto publicado com sucesso.'
          : 'Rascunho salvo com sucesso.',
      );
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          // EX-02: preserva 100% do estado digitado no editor e abre reautenticação inline
          onSessionExpired();
          return;
        }
        setErrorBanner(error.message);
        if (error.fieldErrors !== undefined) {
          setFieldErrors(error.fieldErrors);
        }
        if (
          error.code === 'SLUG_CONFLICT' &&
          typeof error.details?.suggestedSlug === 'string'
        ) {
          setSuggestedSlug(error.details.suggestedSlug);
        }
      } else {
        setErrorBanner('Erro inesperado ao salvar projeto. Suas alterações foram preservadas.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-surface p-8 text-center text-sm text-fg-muted">
        Carregando editor de projeto...
      </div>
    );
  }

  const fieldErrorList = Object.entries(fieldErrors);

  return (
    <section aria-labelledby="editor-heading" className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="editor-heading" className="text-2xl font-bold tracking-[-0.02em] text-fg">
            {activeId === null ? 'Novo Projeto' : 'Editar Projeto'}
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Rascunho exige apenas Título. Publicar exige resumo, área(s), conteúdo completo e capa com texto alternativo (3–200 caracteres).
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle"
        >
          Voltar para Projetos
        </button>
      </div>

      {errorBanner !== null && (
        <div
          role="alert"
          className="mt-5 rounded-md border border-danger bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          <p className="font-medium">{errorBanner}</p>
          {suggestedSlug !== null && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs">Sugestão disponível:</span>
              <code className="font-mono text-xs">{suggestedSlug}</code>
              <button
                type="button"
                onClick={() => {
                  setSlug(suggestedSlug);
                  setSuggestedSlug(null);
                  setErrorBanner(null);
                  markDirty();
                }}
                className="rounded border border-danger bg-surface px-2.5 py-1 text-xs font-medium text-danger hover:bg-surface-subtle"
              >
                Usar sugestão
              </button>
            </div>
          )}
          {fieldErrorList.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {fieldErrorList.map(([field, messages]) => (
                <li key={field}>
                  <strong>{field}:</strong> {messages.join(' ')}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {successBanner !== null && (
        <div
          role="status"
          className="mt-5 rounded-md border border-success bg-success-bg px-4 py-3 text-sm text-success"
        >
          {successBanner}
        </div>
      )}

      <div className="mt-6 space-y-6">
        {/* Bloco 1: Identificação */}
        <fieldset className="rounded-lg border border-border bg-surface p-5 sm:p-6">
          <legend className="px-1 text-base font-semibold text-fg">
            1. Identificação e Classificação
          </legend>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor={titleId} className="block text-sm font-medium text-fg">
                Título *
              </label>
              <input
                id={titleId}
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  markDirty();
                }}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={slugId} className="block text-sm font-medium text-fg">
                  Slug único (opcional em rascunho)
                </label>
                <input
                  id={slugId}
                  type="text"
                  maxLength={80}
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    markDirty();
                  }}
                  placeholder="meu-projeto-tecnico"
                  className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg placeholder:text-fg-muted"
                />
              </div>

              <div>
                <label htmlFor={dateId} className="block text-sm font-medium text-fg">
                  Mês/Ano do projeto (YYYY-MM)
                </label>
                <input
                  id={dateId}
                  type="text"
                  maxLength={7}
                  value={projectDate}
                  onChange={(e) => {
                    setProjectDate(e.target.value);
                    markDirty();
                  }}
                  placeholder="2026-12"
                  className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg placeholder:text-fg-muted"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-fg">Áreas de atuação</span>
              <div className="mt-2 flex flex-wrap gap-3">
                {ALL_AREAS.map((area) => {
                  const checked = areas.includes(area);
                  return (
                    <label
                      key={area}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-subtle px-3 py-2 text-sm text-fg"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArea(area)}
                        className="h-4 w-4"
                      />
                      <span>{formatAreaLabel(area)}</span>
                    </label>
                  );
                })}
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-subtle px-3 py-2 text-sm text-fg sm:ml-auto">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => {
                      setFeatured(e.target.checked);
                      markDirty();
                    }}
                    className="h-4 w-4"
                  />
                  <span>Destacar na Home</span>
                </label>
              </div>
            </div>

            <div>
              <label htmlFor={summaryId} className="block text-sm font-medium text-fg">
                Resumo (máx. 320 caracteres)
              </label>
              <textarea
                id={summaryId}
                rows={2}
                maxLength={320}
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  markDirty();
                }}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg"
              />
            </div>

            <div>
              <label htmlFor={tagsId} className="block text-sm font-medium text-fg">
                Tags / Stack (separadas por vírgula, até 15)
              </label>
              <input
                id={tagsId}
                type="text"
                value={tagsText}
                onChange={(e) => {
                  setTagsText(e.target.value);
                  markDirty();
                }}
                placeholder="TypeScript, Astro, DynamoDB, Python"
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg placeholder:text-fg-muted"
              />
            </div>
          </div>
        </fieldset>

        {/* Bloco 2: Estudo de Caso Markdown */}
        <fieldset className="rounded-lg border border-border bg-surface p-5 sm:p-6">
          <legend className="px-1 text-base font-semibold text-fg">
            2. Estudo de Caso (Markdown sanitizado)
          </legend>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor={contextId} className="block text-sm font-medium text-fg">
                Contexto e Problema
              </label>
              <textarea
                id={contextId}
                rows={4}
                value={contextProblem}
                onChange={(e) => {
                  setContextProblem(e.target.value);
                  markDirty();
                }}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg"
              />
            </div>

            <div>
              <label htmlFor={solutionId} className="block text-sm font-medium text-fg">
                Solução Adotada (aceita blocos de código ```ts / ```python)
              </label>
              <textarea
                id={solutionId}
                rows={6}
                value={solution}
                onChange={(e) => {
                  setSolution(e.target.value);
                  markDirty();
                }}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg"
              />
            </div>

            <div>
              <label htmlFor={resultsId} className="block text-sm font-medium text-fg">
                Resultados e Métricas
              </label>
              <textarea
                id={resultsId}
                rows={3}
                value={resultsMetrics}
                onChange={(e) => {
                  setResultsMetrics(e.target.value);
                  markDirty();
                }}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={demoId} className="block text-sm font-medium text-fg">
                  URL de Demo (opcional — NDA)
                </label>
                <input
                  id={demoId}
                  type="url"
                  value={demoUrl}
                  onChange={(e) => {
                    setDemoUrl(e.target.value);
                    markDirty();
                  }}
                  placeholder="https://..."
                  className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg placeholder:text-fg-muted"
                />
              </div>

              <div>
                <label htmlFor={repoId} className="block text-sm font-medium text-fg">
                  URL do Repositório (opcional — NDA)
                </label>
                <input
                  id={repoId}
                  type="url"
                  value={repoUrl}
                  onChange={(e) => {
                    setRepoUrl(e.target.value);
                    markDirty();
                  }}
                  placeholder="https://github.com/..."
                  className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg placeholder:text-fg-muted"
                />
              </div>
            </div>
          </div>
        </fieldset>

        {/* Bloco 3: Mídia (Capa + Galeria até 5) */}
        <fieldset className="rounded-lg border border-border bg-surface p-5 sm:p-6">
          <legend className="px-1 text-base font-semibold text-fg">
            3. Mídia (JPEG, PNG, WebP ou AVIF até 2 MB · SVG bloqueado)
          </legend>

          {uploadProgress !== null && (
            <div className="mt-4 space-y-1.5">
              <p className="font-mono text-xs text-fg-muted">
                {uploadLabel ?? 'Enviando...'} ({uploadProgress}%)
              </p>
              <progress className="upload-progress" value={uploadProgress} max={100} />
            </div>
          )}

          {uploadProgress === null && uploadLabel !== null && (
            <p className="mt-3 text-xs text-success" role="status">
              {uploadLabel}
            </p>
          )}

          <div className="mt-5 space-y-6">
            {/* Capa */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-fg">Imagem de Capa</h2>
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-subtle">
                  <span>{cover === null ? 'Enviar capa' : 'Substituir capa'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="sr-only"
                    onChange={(e) => {
                      void handleUploadImage(e, 'cover');
                    }}
                  />
                </label>
              </div>

              {cover !== null && (
                <div className="mt-3 grid grid-cols-1 gap-4 rounded-md border border-border bg-surface-subtle p-4 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <img
                      src={cover.previewSrc}
                      alt={cover.alt || 'Prévia da capa'}
                      width={640}
                      height={360}
                      className="aspect-video w-full rounded border border-border object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                    <div>
                      <label htmlFor={coverAltId} className="block text-xs font-medium text-fg">
                        Texto alternativo (alt text) *
                      </label>
                      <input
                        id={coverAltId}
                        type="text"
                        maxLength={200}
                        value={cover.alt}
                        onChange={(e) => {
                          setCover({ ...cover, alt: e.target.value });
                          markDirty();
                        }}
                        placeholder="Descreva a imagem de capa para leitores de tela"
                        className="mt-1 block w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-fg"
                      />
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={handleRemoveCover}
                        className="inline-flex min-h-9 items-center rounded-md bg-danger-solid px-3 py-1.5 text-xs font-medium text-on-danger hover:bg-danger-hover"
                      >
                        Remover capa
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Galeria */}
            <div className="border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-fg">
                  Galeria ({gallery.length}/5 imagens)
                </h2>
                {gallery.length < 5 && (
                  <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-subtle">
                    <span>Adicionar imagem à galeria</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="sr-only"
                      onChange={(e) => {
                        void handleUploadImage(e, 'gallery');
                      }}
                    />
                  </label>
                )}
              </div>

              {gallery.length > 0 && (
                <div className="mt-3 space-y-3">
                  {gallery.map((item, idx) => (
                    <div
                      key={`${item.kind}-${item.keyOrUploadId}-${String(idx)}`}
                      className="grid grid-cols-1 gap-4 rounded-md border border-border bg-surface-subtle p-4 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <img
                          src={item.previewSrc}
                          alt={item.alt || `Imagem ${idx + 1} da galeria`}
                          width={640}
                          height={360}
                          className="aspect-video w-full rounded border border-border object-cover"
                        />
                      </div>
                      <div className="flex flex-col justify-between gap-3 sm:col-span-8">
                        <div>
                          <label
                            htmlFor={`${galleryAltPrefix}-${String(idx)}`}
                            className="block text-xs font-medium text-fg"
                          >
                            Texto alternativo da imagem {idx + 1} *
                          </label>
                          <input
                            id={`${galleryAltPrefix}-${String(idx)}`}
                            type="text"
                            maxLength={200}
                            value={item.alt}
                            onChange={(e) => {
                              const nextAlt = e.target.value;
                              setGallery((prev) =>
                                prev.map((entry, i) =>
                                  i === idx ? { ...entry, alt: nextAlt } : entry,
                                ),
                              );
                              markDirty();
                            }}
                            placeholder="Descrição objetiva da captura/diagrama"
                            className="mt-1 block w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-fg"
                          />
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryItem(idx)}
                            className="inline-flex min-h-9 items-center rounded-md bg-danger-solid px-3 py-1.5 text-xs font-medium text-on-danger hover:bg-danger-hover"
                          >
                            Remover imagem
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </fieldset>
      </div>

      {/* Barra sticky de ações */}
      <div className="sticky bottom-0 z-20 mt-8 border-t border-border bg-surface/95 py-4 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={saving}
            aria-busy={saving}
            onClick={() => {
              void handleSave('draft');
            }}
            className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-55"
          >
            {saving ? 'Salvando...' : 'Salvar rascunho'}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {activeId !== null && (
              <a
                href={`/admin/projetos/${encodeURIComponent(activeId)}/preview`}
                className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle"
              >
                Pré-visualizar
              </a>
            )}
            <button
              type="button"
              disabled={saving}
              aria-busy={saving}
              onClick={() => {
                void handleSave('published');
              }}
              className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 py-2 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {saving ? 'Publicando...' : 'Publicar'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
