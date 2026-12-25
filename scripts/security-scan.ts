import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

interface ScanRule {
  readonly id: string;
  readonly description: string;
  readonly pattern: RegExp;
  readonly scope: 'all' | 'src';
}

interface Finding {
  readonly file: string;
  readonly line: number;
  readonly ruleId: string;
  readonly description: string;
}

const IGNORED_DIRS = new Set([
  '.git',
  '.astro',
  'node_modules',
  'dist',
  'coverage',
  'doc',
  '.opencode',
]);

const SCANNABLE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.astro',
  '.css',
  '.json',
  '.yml',
  '.yaml',
]);

const RULES: readonly ScanRule[] = [
  {
    id: 'SECRET_AWS_ACCESS_KEY',
    description: 'Possível chave de acesso AWS hardcoded (AKIA/ASIA)',
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
    scope: 'all',
  },
  {
    id: 'SECRET_PRIVATE_KEY',
    description: 'Possível chave privada PEM em texto claro',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    scope: 'all',
  },
  {
    id: 'SECRET_RESEND_KEY',
    description: 'Possível API key do Resend hardcoded',
    pattern: /\bre_[A-Za-z0-9]{20,}\b/,
    scope: 'all',
  },
  {
    id: 'SECRET_GITHUB_TOKEN',
    description: 'Possível token GitHub hardcoded',
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/,
    scope: 'all',
  },
  {
    id: 'SAST_DYNAMIC_EVAL',
    description: 'Uso proibido de eval() ou new Function()',
    pattern: /\b(?:eval\s*\(|new\s+Function\s*\()/,
    scope: 'src',
  },
  {
    id: 'SAST_CHILD_PROCESS',
    description: 'Importação proibida de node:child_process em código da aplicação',
    pattern: /['"](?:node:)?child_process['"]/,
    scope: 'src',
  },
  {
    id: 'SAST_DANGEROUS_INNER_HTML',
    description: 'Uso proibido de dangerouslySetInnerHTML sem revisão dedicada',
    pattern: /\bdangerouslySetInnerHTML\b/,
    scope: 'src',
  },
  {
    id: 'SAST_DOM_INNER_HTML',
    description: 'Atribuição direta a .innerHTML em código de aplicação',
    pattern: /\.innerHTML\s*=/,
    scope: 'src',
  },
  {
    id: 'CSP_EXTERNAL_GOOGLE_FONTS',
    description: 'Referência externa a Google Fonts proibida (fontes devem ser self-hosted)',
    pattern: /fonts\.(?:googleapis|gstatic)\.com/i,
    scope: 'src',
  },
];

async function walkFiles(dir: string, acc: string[]): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkFiles(fullPath, acc);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const isEnvFile = entry.name === '.env' || entry.name.startsWith('.env.');
      if (SCANNABLE_EXTENSIONS.has(ext) || isEnvFile) {
        acc.push(fullPath);
      }
    }
  }
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const files: string[] = [];
  await walkFiles(rootDir, files);

  const findings: Finding[] = [];

  for (const file of files) {
    const rel = path.relative(rootDir, file).replace(/\\/g, '/');
    if (rel === 'scripts/security-scan.ts' || rel === 'package-lock.json') {
      continue;
    }

    const content = await readFile(file, 'utf8');
    const lines = content.split(/\r?\n/);
    const isSrc = rel.startsWith('src/');

    for (const rule of RULES) {
      if (rule.scope === 'src' && !isSrc) {
        continue;
      }
      for (let i = 0; i < lines.length; i += 1) {
        const lineText = lines[i];
        if (lineText !== undefined && rule.pattern.test(lineText)) {
          findings.push({
            file: rel,
            line: i + 1,
            ruleId: rule.id,
            description: rule.description,
          });
        }
      }
    }
  }

  if (findings.length > 0) {
    console.error(`[security-scan] ${findings.length} violação(ões) encontrada(s):`);
    for (const finding of findings) {
      console.error(`  - ${finding.file}:${finding.line} [${finding.ruleId}] ${finding.description}`);
    }
    process.exit(1);
  }

  console.log(`[security-scan] OK (${files.length} arquivos inspecionados, 0 violações).`);
}

main().catch((err: unknown) => {
  console.error('[security-scan] Falha inesperada:', err);
  process.exit(1);
});
