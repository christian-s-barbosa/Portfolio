import {
  CloudFrontClient,
  CreateInvalidationCommand,
} from '@aws-sdk/client-cloudfront';
import type { CacheInvalidatorPort } from '@/application/ports/cacheInvalidatorPort';
import type { IdGeneratorPort, LoggerPort } from '@/application/ports/systemPorts';

export interface CloudFrontInvalidatorOptions {
  readonly distributionId: string;
  readonly logger: LoggerPort;
  readonly idGenerator: IdGeneratorPort;
  readonly clientOverride?: CloudFrontClient;
}

export class CloudFrontInvalidator implements CacheInvalidatorPort {
  private readonly distributionId: string;
  private readonly logger: LoggerPort;
  private readonly idGenerator: IdGeneratorPort;
  private readonly client: CloudFrontClient;

  constructor(options: CloudFrontInvalidatorOptions) {
    this.distributionId = options.distributionId;
    this.logger = options.logger;
    this.idGenerator = options.idGenerator;
    // CloudFront control plane opera em us-east-1
    this.client = options.clientOverride ?? new CloudFrontClient({ region: 'us-east-1' });
  }

  async invalidateBestEffort(paths: readonly string[]): Promise<void> {
    const uniquePaths = [...new Set(paths.filter((p) => p.startsWith('/')))];
    if (uniquePaths.length === 0 || this.distributionId.trim().length === 0) {
      return;
    }

    try {
      await this.client.send(
        new CreateInvalidationCommand({
          DistributionId: this.distributionId,
          InvalidationBatch: {
            CallerReference: `portfolio-${this.idGenerator.ulid()}`,
            Paths: {
              Quantity: uniquePaths.length,
              Items: uniquePaths,
            },
          },
        }),
      );
    } catch (error: unknown) {
      // Best-effort: jamais quebra uma mutação já persistida (SLA <= 4 min via s-maxage + swr)
      this.logger.warn('cdn.invalidation.failed', {
        pathCount: uniquePaths.length,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  }
}
