-- ============================================================================
-- HP Academy Hub — Seed Oficial de Recursos Iniciais (Idempotente)
-- ============================================================================

INSERT INTO hub.resources (
  slug,
  name,
  description,
  url,
  category,
  icon,
  accent_color,
  show_copy_button,
  requires_permission,
  open_in_new_tab,
  display_order,
  is_active
)
VALUES
  -- Bloco 1: Aplicativos
  (
    'crm',
    'CRM',
    'Gestão de leads, funil comercial e atendimento de vendas',
    'https://crm.hpacademy.com.br',
    'app',
    'Briefcase',
    '#eb5b29',
    false,
    true,
    true,
    10,
    true
  ),
  (
    'adm',
    'ADM',
    'Gestão acadêmica, matrículas, turmas, financeiro e contratos',
    'https://adm.hpacademy.com.br',
    'app',
    'LayoutGrid',
    '#012d63',
    false,
    true,
    true,
    20,
    true
  ),
  (
    'portal-aluno',
    'Portal do Aluno',
    'Ambiente de estudos, materiais e acompanhamento do estudante',
    'https://aluno.forcaisoladas.com.br',
    'app',
    'GraduationCap',
    '#0e7490',
    false,
    true,
    true,
    30,
    true
  ),

  -- Bloco 2: Outros Recursos (Links Públicos & LPs)
  (
    'site-hp-academy',
    'Site HP Academy',
    'Site institucional oficial da HP Academy',
    'https://hpacademy.com.br',
    'resource',
    'Globe',
    '#012d63',
    true,
    false,
    true,
    10,
    true
  ),
  (
    'lp-captacao',
    'Landing Page de Captação',
    'Página oficial de pré-matrícula e reserva de vaga',
    'https://adm.hpacademy.com.br/reserva',
    'resource',
    'Sparkles',
    '#eb5b29',
    true,
    false,
    true,
    20,
    true
  ),
  (
    'lp-agendamento',
    'Landing Page de Agendamento',
    'Agendamento online de visitas e avaliação diagnóstica',
    'https://hpacademy.com.br/agendar',
    'resource',
    'CalendarCheck',
    '#0f766e',
    true,
    false,
    true,
    30,
    true
  )
ON CONFLICT (slug) DO NOTHING;
