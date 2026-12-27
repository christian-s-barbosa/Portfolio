import type { MessageRepository } from '@/application/ports/messageRepository';
import type { ProjectRepository } from '@/application/ports/projectRepository';
import type { ClockPort } from '@/application/ports/systemPorts';
import {
  buildBackupPayloadV1,
  type BackupPayloadV1,
} from '@/domain/backup/backupTypes';

export class ExportBackupUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly messageRepository: MessageRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<BackupPayloadV1> {
    const nowIso = this.clock.now().toISOString();
    const nowEpochSec = this.clock.nowEpochSec();

    const [projects, messages] = await Promise.all([
      this.projectRepository.getAllFullProjectsForBackup(),
      this.messageRepository.listActiveDesc(nowEpochSec),
    ]);

    return buildBackupPayloadV1({
      exportedAt: nowIso,
      projects,
      messages,
    });
  }
}
