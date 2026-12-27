import {
  BatchGetCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import { AppError } from '@/domain/errors/appError';
import type {
  Project,
  ProjectStatus,
  ProjectSummary,
} from '@/domain/project/projectTypes';
import {
  DYNAMO_GSI1_NAME,
  dynamoKeys,
  getTransactionCancellationReasons,
  isConditionalCheckFailed,
  toDynamoServiceUnavailable,
} from '@/infrastructure/dynamodb/keyBuilder';

const BATCH_GET_CHUNK_SIZE = 100;
const MAX_UNPROCESSED_RETRIES = 5;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toProjectSummary(item: Record<string, unknown>): ProjectSummary {
  return {
    id: String(item.id),
    slug: String(item.slug),
    title: String(item.title),
    summary: String(item.summary ?? ''),
    areas: (item.areas as ProjectSummary['areas']) ?? [],
    tags: (item.tags as readonly string[]) ?? [],
    ...(item.coverImage !== undefined
      ? { coverImage: item.coverImage as NonNullable<ProjectSummary['coverImage']> }
      : {}),
    ...(typeof item.projectDate === 'string' ? { projectDate: item.projectDate } : {}),
    featured: Boolean(item.featured),
    status: item.status as ProjectStatus,
    ...(typeof item.publishedAt === 'string' ? { publishedAt: item.publishedAt } : {}),
    updatedAt: String(item.updatedAt),
  };
}

function toFullProject(item: Record<string, unknown>): Project {
  const summary = toProjectSummary(item);
  return {
    ...summary,
    contextProblem: String(item.contextProblem ?? ''),
    solution: String(item.solution ?? ''),
    resultsMetrics: String(item.resultsMetrics ?? ''),
    gallery: (item.gallery as Project['gallery']) ?? [],
    ...(typeof item.repoUrl === 'string' ? { repoUrl: item.repoUrl } : {}),
    ...(typeof item.demoUrl === 'string' ? { demoUrl: item.demoUrl } : {}),
    createdAt: String(item.createdAt),
  };
}

function buildProjectItemRecord(project: Project): Record<string, unknown> {
  const keys = dynamoKeys.project(project.id);
  const gsi1 = dynamoKeys.projectGsi1(project);
  return {
    ...keys,
    ...gsi1,
    entityType: 'PROJECT',
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    areas: [...project.areas],
    tags: [...project.tags],
    contextProblem: project.contextProblem,
    solution: project.solution,
    resultsMetrics: project.resultsMetrics,
    ...(project.coverImage !== undefined ? { coverImage: project.coverImage } : {}),
    gallery: [...project.gallery],
    ...(project.projectDate !== undefined ? { projectDate: project.projectDate } : {}),
    ...(project.repoUrl !== undefined ? { repoUrl: project.repoUrl } : {}),
    ...(project.demoUrl !== undefined ? { demoUrl: project.demoUrl } : {}),
    featured: project.featured,
    status: project.status,
    ...(project.publishedAt !== undefined ? { publishedAt: project.publishedAt } : {}),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export class DynamoProjectRepository implements ProjectRepository {
  constructor(
    private readonly docClient: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async listSummariesByStatus(status: ProjectStatus): Promise<readonly ProjectSummary[]> {
    try {
      const results: ProjectSummary[] = [];
      let exclusiveStartKey: Record<string, unknown> | undefined;

      do {
        const response = await this.docClient.send(
          new QueryCommand({
            TableName: this.tableName,
            IndexName: DYNAMO_GSI1_NAME,
            KeyConditionExpression: 'GSI1PK = :pk',
            ExpressionAttributeValues: {
              ':pk': dynamoKeys.statusGsi1Pk(status),
            },
            ScanIndexForward: false,
            ...(exclusiveStartKey !== undefined ? { ExclusiveStartKey: exclusiveStartKey } : {}),
          }),
        );

        for (const item of response.Items ?? []) {
          results.push(toProjectSummary(item as Record<string, unknown>));
        }

        exclusiveStartKey = response.LastEvaluatedKey as Record<string, unknown> | undefined;
      } while (exclusiveStartKey !== undefined);

      return results;
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async findById(id: string): Promise<Project | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.project(id),
        }),
      );
      if (response.Item === undefined) {
        return null;
      }
      return toFullProject(response.Item as Record<string, unknown>);
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async findBySlug(slug: string): Promise<Project | null> {
    try {
      const lockRes = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.slugLock(slug),
        }),
      );
      const projectId = lockRes.Item?.projectId;
      if (typeof projectId !== 'string' || projectId.length === 0) {
        return null;
      }
      return this.findById(projectId);
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async isSlugAvailable(slug: string, excludeProjectId?: string): Promise<boolean> {
    try {
      const lockRes = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.slugLock(slug),
        }),
      );
      if (lockRes.Item === undefined) {
        return true;
      }
      if (excludeProjectId !== undefined && lockRes.Item.projectId === excludeProjectId) {
        return true;
      }
      return false;
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async getAllFullProjectsForBackup(): Promise<readonly Project[]> {
    const [published, drafts] = await Promise.all([
      this.listSummariesByStatus('published'),
      this.listSummariesByStatus('draft'),
    ]);

    const ids = [...new Set([...published, ...drafts].map((item) => item.id))];
    if (ids.length === 0) {
      return [];
    }

    try {
      const fullProjects: Project[] = [];

      for (let i = 0; i < ids.length; i += BATCH_GET_CHUNK_SIZE) {
        let pendingKeys: Record<string, unknown>[] = ids
          .slice(i, i + BATCH_GET_CHUNK_SIZE)
          .map((id) => ({ ...dynamoKeys.project(id) }));

        let attempt = 0;
        while (pendingKeys.length > 0) {
          const response = await this.docClient.send(
            new BatchGetCommand({
              RequestItems: {
                [this.tableName]: { Keys: pendingKeys },
              },
            }),
          );

          const batchItems = response.Responses?.[this.tableName] ?? [];
          for (const item of batchItems) {
            fullProjects.push(toFullProject(item as Record<string, unknown>));
          }

          const unprocessed = response.UnprocessedKeys?.[this.tableName]?.Keys;
          if (unprocessed === undefined || unprocessed.length === 0) {
            break;
          }

          attempt += 1;
          if (attempt > MAX_UNPROCESSED_RETRIES) {
            throw new AppError(
              'SERVICE_UNAVAILABLE',
              'Não foi possível concluir a leitura completa dos projetos para backup.',
            );
          }

          pendingKeys = unprocessed as Record<string, unknown>[];
          await sleepMs(50 * 2 ** (attempt - 1));
        }
      }

      return fullProjects;
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async createWithSlugLock(project: Project): Promise<void> {
    try {
      await this.docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.tableName,
                Item: buildProjectItemRecord(project),
                ConditionExpression: 'attribute_not_exists(PK)',
              },
            },
            {
              Put: {
                TableName: this.tableName,
                Item: {
                  ...dynamoKeys.slugLock(project.slug),
                  entityType: 'SLUG_LOCK',
                  projectId: project.id,
                  slug: project.slug,
                  updatedAt: project.updatedAt,
                },
                ConditionExpression: 'attribute_not_exists(PK)',
              },
            },
          ],
        }),
      );
    } catch (error: unknown) {
      const reasons = getTransactionCancellationReasons(error);
      if (reasons !== null && reasons[1]?.Code === 'ConditionalCheckFailed') {
        throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.', {
          cause: error,
        });
      }
      throw toDynamoServiceUnavailable(error);
    }
  }

  async updateWithOptionalSlugRename(
    project: Project,
    previousSlug: string,
  ): Promise<void> {
    if (project.slug === previousSlug) {
      try {
        await this.docClient.send(
          new PutCommand({
            TableName: this.tableName,
            Item: buildProjectItemRecord(project),
            ConditionExpression: 'attribute_exists(PK) AND #slug = :oldSlug',
            ExpressionAttributeNames: { '#slug': 'slug' },
            ExpressionAttributeValues: { ':oldSlug': previousSlug },
          }),
        );
        return;
      } catch (error: unknown) {
        if (isConditionalCheckFailed(error)) {
          throw new AppError('NOT_FOUND', 'Projeto não encontrado ou modificado concorrentemente.');
        }
        throw toDynamoServiceUnavailable(error);
      }
    }

    // Renomeação atômica em 3 itens: Put novo lock + Delete antigo lock + Put projeto
    try {
      await this.docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.tableName,
                Item: {
                  ...dynamoKeys.slugLock(project.slug),
                  entityType: 'SLUG_LOCK',
                  projectId: project.id,
                  slug: project.slug,
                  updatedAt: project.updatedAt,
                },
                ConditionExpression: 'attribute_not_exists(PK)',
              },
            },
            {
              Delete: {
                TableName: this.tableName,
                Key: dynamoKeys.slugLock(previousSlug),
                ConditionExpression: 'projectId = :projectId',
                ExpressionAttributeValues: { ':projectId': project.id },
              },
            },
            {
              Put: {
                TableName: this.tableName,
                Item: buildProjectItemRecord(project),
                ConditionExpression: 'attribute_exists(PK) AND #slug = :oldSlug',
                ExpressionAttributeNames: { '#slug': 'slug' },
                ExpressionAttributeValues: { ':oldSlug': previousSlug },
              },
            },
          ],
        }),
      );
    } catch (error: unknown) {
      const reasons = getTransactionCancellationReasons(error);
      if (reasons !== null) {
        if (reasons[0]?.Code === 'ConditionalCheckFailed') {
          throw new AppError('SLUG_CONFLICT', 'Este slug já está em uso por outro projeto.', {
            cause: error,
          });
        }
        if (
          reasons[1]?.Code === 'ConditionalCheckFailed' ||
          reasons[2]?.Code === 'ConditionalCheckFailed'
        ) {
          throw new AppError(
            'NOT_FOUND',
            'Projeto não encontrado ou modificado concorrentemente.',
            { cause: error },
          );
        }
      }
      throw toDynamoServiceUnavailable(error);
    }
  }

  async deleteWithSlugLock(id: string, slug: string): Promise<void> {
    try {
      await this.docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Delete: {
                TableName: this.tableName,
                Key: dynamoKeys.project(id),
                ConditionExpression: 'attribute_exists(PK)',
              },
            },
            {
              Delete: {
                TableName: this.tableName,
                Key: dynamoKeys.slugLock(slug),
                ConditionExpression: 'projectId = :projectId',
                ExpressionAttributeValues: { ':projectId': id },
              },
            },
          ],
        }),
      );
    } catch (error: unknown) {
      const reasons = getTransactionCancellationReasons(error);
      if (
        reasons !== null &&
        (reasons[0]?.Code === 'ConditionalCheckFailed' ||
          reasons[1]?.Code === 'ConditionalCheckFailed')
      ) {
        throw new AppError('NOT_FOUND', 'Projeto não encontrado ou modificado concorrentemente.');
      }
      throw toDynamoServiceUnavailable(error);
    }
  }
}
