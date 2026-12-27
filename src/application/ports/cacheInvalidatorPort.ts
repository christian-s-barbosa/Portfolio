export interface CacheInvalidatorPort {
  invalidateBestEffort(paths: readonly string[]): Promise<void>;
}
