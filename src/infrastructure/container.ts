import path from 'node:path';
import { GetHomeDataUseCase } from '@/application/use-cases/public/getHomeData';
import { GetPublishedProjectBySlugUseCase } from '@/application/use-cases/public/getPublishedProjectBySlug';
import { GetSitemapEntriesUseCase } from '@/application/use-cases/public/getSitemapEntries';
import { ListPublishedProjectsUseCase } from '@/application/use-cases/public/listPublishedProjects';
import { FileCvRepository } from '@/infrastructure/content/fileCvRepository';
import { FileProjectRepository } from '@/infrastructure/content/fileProjectRepository';

export interface StaticSiteConfig {
  readonly siteOrigin: string;
  readonly basePath: string;
  readonly publicSiteUrl: string;
}

export interface AppUseCases {
  readonly getHomeData: GetHomeDataUseCase;
  readonly listPublishedProjects: ListPublishedProjectsUseCase;
  readonly getPublishedProjectBySlug: GetPublishedProjectBySlugUseCase;
  readonly getSitemapEntries: GetSitemapEntriesUseCase;
}

export interface AppContainer {
  readonly siteConfig: StaticSiteConfig;
  readonly useCases: AppUseCases;
}

function resolveSiteConfig(): StaticSiteConfig {
  const siteOrigin = (process.env.SITE_URL ?? 'https://christian-s-barbosa.github.io').replace(
    /\/+$/,
    '',
  );
  const rawBase = process.env.SITE_BASE ?? '/Portfolio';
  const cleanBase = rawBase.replace(/^\/+|\/+$/g, '');
  const basePath = cleanBase.length === 0 ? '/' : `/${cleanBase}`;
  const publicSiteUrl = basePath === '/' ? siteOrigin : `${siteOrigin}${basePath}`;

  return {
    siteOrigin,
    basePath,
    publicSiteUrl,
  };
}

let cachedContainer: AppContainer | null = null;

export function getContainer(): AppContainer {
  if (cachedContainer !== null) {
    return cachedContainer;
  }

  const siteConfig = resolveSiteConfig();
  const rootDir = process.cwd();
  const projectsDir = path.join(rootDir, 'src', 'data', 'projects');
  const publicDir = path.join(rootDir, 'public');

  const projectRepository = new FileProjectRepository({
    projectsDir,
    publicDir,
    basePath: siteConfig.basePath,
  });

  const cvRepository = new FileCvRepository({
    publicDir,
    basePath: siteConfig.basePath,
  });

  const useCases: AppUseCases = {
    getHomeData: new GetHomeDataUseCase(projectRepository, cvRepository),
    listPublishedProjects: new ListPublishedProjectsUseCase(projectRepository),
    getPublishedProjectBySlug: new GetPublishedProjectBySlugUseCase(projectRepository),
    getSitemapEntries: new GetSitemapEntriesUseCase(projectRepository, siteConfig.publicSiteUrl),
  };

  cachedContainer = {
    siteConfig,
    useCases,
  };

  return cachedContainer;
}

export function resetContainerForTests(): void {
  cachedContainer = null;
}
