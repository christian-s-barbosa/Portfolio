import type { Project, ProjectStatus, ProjectSummary } from '@/domain/project/projectTypes';

export interface ProjectRepository {
  listSummariesByStatus(status: ProjectStatus): Promise<readonly ProjectSummary[]>;
  findById(id: string): Promise<Project | null>;
  findBySlug(slug: string): Promise<Project | null>;
  isSlugAvailable(slug: string, excludeProjectId?: string): Promise<boolean>;
  getAllFullProjectsForBackup(): Promise<readonly Project[]>;
  createWithSlugLock(project: Project): Promise<void>;
  updateWithOptionalSlugRename(project: Project, previousSlug: string): Promise<void>;
  deleteWithSlugLock(id: string, slug: string): Promise<void>;
}
