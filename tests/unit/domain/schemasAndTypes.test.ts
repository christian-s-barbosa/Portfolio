import { describe, expect, it } from 'vitest';
import {
  loginInputSchema,
  recoveryConfirmSchema,
  recoveryRequestSchema,
} from '@/domain/auth/authSchemas';
import {
  BACKUP_LGPD_NOTICE,
  BACKUP_SCHEMA_VERSION,
  buildBackupPayloadV1,
} from '@/domain/backup/backupTypes';
import {
  contactInputSchema,
  isHoneypotTriggered,
} from '@/domain/contact/contactSchemas';
import { STATIC_PROFILE_CONTENT } from '@/domain/content/profileContent';
import {
  DEFAULT_CV_FILENAME,
  sanitizeCvFileName,
} from '@/domain/cv/cvTypes';
import type { Project } from '@/domain/project/projectTypes';
import {
  buildBreadcrumbJsonLd,
  buildCreativeWorkJsonLd,
  buildPersonJsonLd,
} from '@/domain/seo/seoTypes';
import {
  confirmUploadSchema,
  getMaxUploadBytesForPurpose,
  presignUploadSchema,
} from '@/domain/upload/uploadSchemas';
import { MAX_CV_BYTES, MAX_IMAGE_BYTES } from '@/domain/upload/uploadTypes';

describe('domain schemas, CV, contato, auth, backup, profile e SEO', () => {
  it('sanitizeCvFileName remove path traversal/caracteres perigosos e aplica fallback curriculo.pdf', () => {
    expect(sanitizeCvFileName('../../CV Christian (2026).PDF')).toBe('CV-Christian-2026.pdf');
    expect(sanitizeCvFileName('C:\\Users\\admin\\meu currículo.pdf')).toBe('meu-curriculo.pdf');
    expect(sanitizeCvFileName(`a${'.'.repeat(120)}b.pdf`)).toBe('a.b.pdf');
    expect(sanitizeCvFileName('...')).toBe(DEFAULT_CV_FILENAME);
    expect(sanitizeCvFileName(undefined)).toBe(DEFAULT_CV_FILENAME);
  });

  it('valida formulário de contato, bloqueia CRLF no nome e detecta honeypot', () => {
    const valid = contactInputSchema.parse({
      name: 'Maria Souza',
      email: 'maria@empresa.com',
      message: 'Gostaria de conversar sobre uma vaga sênior.',
      turnstileToken: 'tok-valid-123',
      website: 'https://spam.bot/' + 'a'.repeat(300),
    });
    expect(isHoneypotTriggered('')).toBe(false);
    expect(isHoneypotTriggered(valid.website)).toBe(true);

    expect(
      contactInputSchema.safeParse({
        name: 'Maria\r\nBcc: evil@test.com',
        email: 'maria@empresa.com',
        message: 'Mensagem com cabeçalho injetado.',
        turnstileToken: 'tok-valid-123',
      }).success,
    ).toBe(false);

    expect(
      contactInputSchema.safeParse({
        name: 'A',
        email: 'invalido',
        message: 'curta',
        turnstileToken: '',
      }).success,
    ).toBe(false);
  });

  it('valida schemas de auth (normalização de e-mail e rawToken, senha >= 12 não só espaços)', () => {
    expect(loginInputSchema.parse({ email: '  Admin@Example.COM ', password: 'x' }).email).toBe(
      'admin@example.com',
    );
    expect(recoveryRequestSchema.parse({ email: 'USER@Test.Dev' }).email).toBe('user@test.dev');

    const validTokenUpper = 'A'.repeat(64);
    expect(
      recoveryConfirmSchema.safeParse({ rawToken: validTokenUpper, newPassword: 'curta' }).success,
    ).toBe(false);
    expect(
      recoveryConfirmSchema.safeParse({ rawToken: validTokenUpper, newPassword: ' '.repeat(14) })
        .success,
    ).toBe(false);
    expect(
      recoveryConfirmSchema.safeParse({ rawToken: 'curto', newPassword: 'senha-forte-1234' })
        .success,
    ).toBe(false);
    const parsedRecovery = recoveryConfirmSchema.parse({
      rawToken: validTokenUpper,
      newPassword: 'senha-forte-1234',
    });
    expect(parsedRecovery.rawToken).toBe('a'.repeat(64));
  });

  it('valida schemas de upload (UUIDv4 normalizado em lowercase e limites de tamanho)', () => {
    expect(getMaxUploadBytesForPurpose('cover')).toBe(MAX_IMAGE_BYTES);
    expect(getMaxUploadBytesForPurpose('gallery')).toBe(MAX_IMAGE_BYTES);
    expect(getMaxUploadBytesForPurpose('cv')).toBe(MAX_CV_BYTES);

    expect(presignUploadSchema.safeParse({ purpose: 'cover', contentLength: 0 }).success).toBe(
      false,
    );
    const parsedConfirm = confirmUploadSchema.parse({
      uploadId: '550E8400-E29B-41D4-A716-446655440000',
      purpose: 'cover',
    });
    expect(parsedConfirm.uploadId).toBe('550e8400-e29b-41d4-a716-446655440000');
    // UUIDv1 (terceiro grupo começa com 1, não 4) deve ser rejeitado
    expect(
      confirmUploadSchema.safeParse({
        uploadId: '550e8400-e29b-11d4-a716-446655440000',
        purpose: 'cover',
      }).success,
    ).toBe(false);
  });

  it('monta BackupPayloadV1 v1.0 com mediaManifest e sem expiresAt nas mensagens (inclusive vazio)', () => {
    const empty = buildBackupPayloadV1({
      exportedAt: '2026-12-25T18:00:00.000Z',
      projects: [],
      messages: [],
    });
    expect(empty.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(empty.lgpdNotice).toBe(BACKUP_LGPD_NOTICE);
    expect(empty.projects).toEqual([]);
    expect(empty.messages).toEqual([]);

    const sampleProject: Project = {
      id: '01P',
      slug: 'proj-1',
      title: 'Projeto 1',
      summary: 'Resumo',
      areas: ['rpa'],
      tags: ['Python'],
      contextProblem: 'C',
      solution: 'S',
      resultsMetrics: 'R',
      coverImage: {
        key: 'projects/01P/c.webp',
        url: 'https://media.example.com/projects/01P/c.webp',
        alt: 'Capa',
        mimeType: 'image/webp',
        sizeBytes: 1000,
      },
      gallery: [
        {
          key: 'projects/01P/g1.png',
          url: 'https://media.example.com/projects/01P/g1.png',
          alt: 'Tela 1',
          mimeType: 'image/png',
          sizeBytes: 2000,
        },
      ],
      featured: true,
      status: 'published',
      publishedAt: '2026-05-01T00:00:00.000Z',
      createdAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-05-02T00:00:00.000Z',
    };

    const backup = buildBackupPayloadV1({
      exportedAt: '2026-12-25T18:00:00.000Z',
      projects: [sampleProject],
      messages: [
        {
          id: '01M',
          name: 'Ana',
          email: 'ana@example.com',
          message: 'Olá, quero contratar.',
          read: false,
          emailDeliveryStatus: 'sent',
          createdAt: '2026-12-01T00:00:00.000Z',
          expiresAt: 1_800_000_000,
        },
      ],
    });

    expect(backup.projects[0]!.mediaManifest).toHaveLength(2);
    expect(backup.projects[0]!.mediaManifest[0]!.role).toBe('cover');
    expect(backup.projects[0]!.mediaManifest[1]!.role).toBe('gallery');
    expect('expiresAt' in backup.messages[0]!).toBe(false);
  });

  it('expõe STATIC_PROFILE_CONTENT nas 3 frentes sem WhatsApp e gera JSON-LD canônico', () => {
    expect(STATIC_PROFILE_CONTENT.skillGroups.map((g) => g.area)).toEqual([
      'fullstack',
      'dados',
      'rpa',
    ]);
    expect(Object.keys(STATIC_PROFILE_CONTENT.channels).sort()).toEqual([
      'email',
      'githubUrl',
      'linkedinUrl',
    ]);

    const person = buildPersonJsonLd('https://portfolio.example.com/', STATIC_PROFILE_CONTENT);
    expect(person['@type']).toBe('Person');
    expect(person.url).toBe('https://portfolio.example.com/');

    const work = buildCreativeWorkJsonLd('https://portfolio.example.com', {
      title: 'Pipeline ETL',
      summary: 'Resumo ETL',
      slug: 'pipeline-etl',
      tags: ['Python', 'SQL'],
      publishedAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-05-02T00:00:00.000Z',
    });
    expect(work.url).toBe('https://portfolio.example.com/projetos/pipeline-etl');
    expect(work.inLanguage).toBe('pt-BR');

    const crumbs = buildBreadcrumbJsonLd('https://portfolio.example.com/', [
      { name: 'Início', path: '/' },
      { name: 'Projetos', path: '/projetos' },
    ]);
    expect(crumbs.itemListElement[1]).toEqual({
      '@type': 'ListItem',
      position: 2,
      name: 'Projetos',
      item: 'https://portfolio.example.com/projetos',
    });
  });
});
