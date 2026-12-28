import { statSync } from 'node:fs';
import path from 'node:path';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { CvRecord } from '@/domain/cv/cvTypes';

export interface FileCvRepositoryOptions {
  readonly publicDir: string;
  readonly basePath: string;
  readonly fileName?: string;
}

/**
 * Detecta automaticamente `public/cv.pdf` no momento do build estático.
 * Se o arquivo existir, os botões "Baixar CV" aparecem com o tamanho real em KB/MB;
 * se não existir, retorna `null` e os botões ficam ocultos (RB-03).
 */
export class FileCvRepository implements CvRepository {
  private readonly fileName: string;

  constructor(private readonly options: FileCvRepositoryOptions) {
    this.fileName = options.fileName ?? 'cv.pdf';
  }

  async getCurrent(): Promise<CvRecord | null> {
    const fullPath = path.join(this.options.publicDir, this.fileName);
    try {
      const fileStat = statSync(fullPath);
      if (!fileStat.isFile() || fileStat.size <= 0) {
        return null;
      }

      const normalizedBase =
        this.options.basePath === '/'
          ? '/'
          : `/${this.options.basePath.replace(/^\/+|\/+$/g, '')}/`;

      return {
        key: this.fileName,
        url: `${normalizedBase}${this.fileName}`,
        fileName: this.fileName,
        sizeBytes: fileStat.size,
        updatedAt: fileStat.mtime.toISOString(),
      };
    } catch {
      return null;
    }
  }

  async saveCurrent(): Promise<void> {
    throw new Error('Operação de escrita indisponível no modo estático (GitHub Pages).');
  }

  async deleteCurrent(): Promise<void> {
    throw new Error('Operação de escrita indisponível no modo estático (GitHub Pages).');
  }
}
