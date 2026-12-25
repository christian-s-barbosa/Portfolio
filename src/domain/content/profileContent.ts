import type { ProjectArea } from '@/domain/project/projectTypes';

export interface TimelineMilestone {
  readonly period: string;
  readonly role: string;
  readonly organization: string;
  readonly summary: string;
}

export interface SkillGroup {
  readonly area: ProjectArea;
  readonly label: string;
  readonly description: string;
  readonly items: readonly string[];
}

export interface DirectContactChannels {
  readonly linkedinUrl: string;
  readonly githubUrl: string;
  readonly email: string;
}

export interface StaticProfileContent {
  readonly brandName: string;
  readonly fullName: string;
  readonly eyebrow: string;
  readonly headline: string;
  readonly lead: string;
  readonly aboutParagraphs: readonly string[];
  readonly timeline: readonly TimelineMilestone[];
  readonly skillGroups: readonly [SkillGroup, SkillGroup, SkillGroup];
  readonly channels: DirectContactChannels;
}

/**
 * Conteúdo estático do MVP mantido no código-fonte (PQ-01).
 * Canais diretos limitados a LinkedIn, GitHub e E-mail (sem WhatsApp no MVP).
 */
export const STATIC_PROFILE_CONTENT: StaticProfileContent = {
  brandName: 'Christian Barbosa',
  fullName: 'Christian Barbosa',
  eyebrow: 'Full-Stack · Ciência de Dados · RPA',
  headline: 'Engenharia de software orientada a clareza, dados e automação.',
  lead: 'Desenvolvo aplicações web full-stack, pipelines analíticos em ciência de dados e automações RPA com foco em confiabilidade, performance e impacto mensurável.',
  aboutParagraphs: [
    'Atuo na interseção entre desenvolvimento web full-stack, análise e modelagem de dados e automação de processos (RPA), transformando gargalos operacionais em sistemas simples, observáveis e sustentáveis.',
    'Priorizo arquitetura limpa, segurança por padrão, métricas objetivas de resultado e entrega contínua com baixo custo operacional.',
  ],
  timeline: [
    {
      period: '2024 — Atual',
      role: 'Engenharia Full-Stack, Dados & RPA',
      organization: 'Projetos Independentes e Consultoria',
      summary:
        'Arquitetura e entrega de aplicações web SSR/API, pipelines analíticos em Python/SQL e automações resilientes de processos críticos.',
    },
    {
      period: '2022 — 2024',
      role: 'Desenvolvimento de Software & Automação',
      organization: 'Projetos Corporativos',
      summary:
        'Integração entre sistemas legados e APIs modernas, redução de tempo operacional com RPA e dashboards orientados a decisão.',
    },
  ],
  skillGroups: [
    {
      area: 'fullstack',
      label: 'Full-Stack',
      description: 'Aplicações web rápidas, seguras, acessíveis e prontas para produção.',
      items: [
        'TypeScript',
        'Astro SSR',
        'React',
        'Node.js',
        'Tailwind CSS',
        'APIs REST',
        'PostgreSQL',
        'DynamoDB',
        'AWS / Cloudflare',
      ],
    },
    {
      area: 'dados',
      label: 'Ciência de Dados',
      description: 'Modelagem estatística, ETL confiável e análises orientadas a métricas.',
      items: [
        'Python',
        'SQL',
        'Pandas',
        'Polars',
        'Scikit-learn',
        'Estatística Aplicada',
        'Visualização de Dados',
        'Pipelines ETL',
      ],
    },
    {
      area: 'rpa',
      label: 'RPA',
      description: 'Automação robusta de rotinas repetitivas com auditoria e tratamento de falhas.',
      items: [
        'Python RPA',
        'Playwright',
        'Integração de APIs',
        'Extração de Documentos',
        'Orquestração e Filas',
        'Monitoramento',
      ],
    },
  ],
  channels: {
    linkedinUrl: 'https://www.linkedin.com/in/christian-s-barbosa',
    githubUrl: 'https://github.com/christian-s-barbosa',
    email: 'contato@christianbarbosa.dev',
  },
};
