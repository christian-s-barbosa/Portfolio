import type { ContactMessage } from '@/domain/contact/contactTypes';
import type { Project } from '@/domain/project/projectTypes';

export const BACKUP_SCHEMA_VERSION = '1.0' as const;

export const BACKUP_LGPD_NOTICE =
  'Este arquivo contém dados pessoais enviados pelo formulário de contato. Armazene-o em local seguro e exclua registros antigos conforme a política de retenção de 12 meses ou solicitação do titular (LGPD / RNF-09).';

export interface BackupMediaManifestEntry {
  readonly role: 'cover' | 'gallery';
  readonly key: string;
  readonly url: string;
  readonly alt: string;
  readonly sizeBytes: number;
}

export interface BackupProjectEntry extends Project {
  readonly mediaManifest: readonly BackupMediaManifestEntry[];
}

export type BackupMessageEntry = Omit<ContactMessage, 'expiresAt'>;

export interface BackupPayloadV1 {
  readonly schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  readonly exportedAt: string;
  readonly lgpdNotice: string;
  readonly projects: readonly BackupProjectEntry[];
  readonly messages: readonly BackupMessageEntry[];
}

export function buildBackupPayloadV1(params: {
  readonly exportedAt: string;
  readonly projects: readonly Project[];
  readonly messages: readonly ContactMessage[];
}): BackupPayloadV1 {
  const projects: BackupProjectEntry[] = params.projects.map((project) => {
    const mediaManifest: BackupMediaManifestEntry[] = [];
    if (project.coverImage !== undefined) {
      mediaManifest.push({
        role: 'cover',
        key: project.coverImage.key,
        url: project.coverImage.url,
        alt: project.coverImage.alt,
        sizeBytes: project.coverImage.sizeBytes,
      });
    }
    for (const image of project.gallery) {
      mediaManifest.push({
        role: 'gallery',
        key: image.key,
        url: image.url,
        alt: image.alt,
        sizeBytes: image.sizeBytes,
      });
    }

    return {
      ...project,
      mediaManifest,
    };
  });

  const messages: BackupMessageEntry[] = params.messages.map((msg) => ({
    id: msg.id,
    name: msg.name,
    email: msg.email,
    message: msg.message,
    read: msg.read,
    emailDeliveryStatus: msg.emailDeliveryStatus,
    ...(msg.emailDeliveryError !== undefined
      ? { emailDeliveryError: msg.emailDeliveryError }
      : {}),
    createdAt: msg.createdAt,
  }));

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: params.exportedAt,
    lgpdNotice: BACKUP_LGPD_NOTICE,
    projects,
    messages,
  };
}
