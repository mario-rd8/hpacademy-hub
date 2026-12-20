-- ============================================================================
-- HP Academy Hub — Migration 002: Permissões Granulares por Módulo (RBAC Fino)
-- Padrão BD-Perfect: 100% idempotente, tabelas normalizadas, RLS ativo, UPSERT.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Catálogo de módulos internos por ferramenta (ex: ADM -> Operacional, ...)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hub.resource_features (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id   uuid NOT NULL REFERENCES hub.resources(id) ON DELETE CASCADE,
  feature_key   text NOT NULL,
  label         text NOT NULL,
  description   text,
  default_on    boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hub_resource_features UNIQUE (resource_id, feature_key)
);

DROP TRIGGER IF EXISTS trg_hub_resource_features_updated_at ON hub.resource_features;
CREATE TRIGGER trg_hub_resource_features_updated_at
  BEFORE UPDATE ON hub.resource_features
  FOR EACH ROW EXECUTE FUNCTION hub.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_hub_resource_features_resource
  ON hub.resource_features (resource_id, display_order);

-- ----------------------------------------------------------------------------
-- 2. Permissões granulares por usuário x módulo (UPSERT atômico)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hub.user_feature_permissions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES hub.profiles(id) ON DELETE CASCADE,
  feature_id  uuid NOT NULL REFERENCES hub.resource_features(id) ON DELETE CASCADE,
  can_access  boolean NOT NULL DEFAULT true,
  granted_by  uuid REFERENCES hub.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hub_user_feature_permissions UNIQUE (user_id, feature_id)
);

DROP TRIGGER IF EXISTS trg_hub_user_feature_permissions_updated_at ON hub.user_feature_permissions;
CREATE TRIGGER trg_hub_user_feature_permissions_updated_at
  BEFORE UPDATE ON hub.user_feature_permissions
  FOR EACH ROW EXECUTE FUNCTION hub.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_hub_user_feature_permissions_user
  ON hub.user_feature_permissions (user_id);

-- ----------------------------------------------------------------------------
-- 3. RPC hub.get_my_features(p_resource_slug) — usada pelo ADM e CRM
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION hub.get_my_features(p_resource_slug text)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = hub, public
AS $$
  SELECT COALESCE(
    (
      SELECT array_agg(rf.feature_key ORDER BY rf.display_order, rf.label)
      FROM hub.resources r
      JOIN hub.resource_features rf
        ON rf.resource_id = r.id
       AND rf.is_active = true
      WHERE r.slug = p_resource_slug
        AND r.is_active = true
        AND hub.has_access(p_resource_slug) = true
        AND (
          hub.is_developer() = true
          OR EXISTS (
            SELECT 1
            FROM hub.user_feature_permissions ufp
            WHERE ufp.user_id = auth.uid()
              AND ufp.feature_id = rf.id
              AND ufp.can_access = true
          )
        )
    ),
    ARRAY[]::text[]
  );
$$;

GRANT EXECUTE ON FUNCTION hub.get_my_features(text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Grants + RLS
-- ----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON hub.resource_features TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON hub.user_feature_permissions TO authenticated, service_role;

ALTER TABLE hub.resource_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE hub.user_feature_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "resource_features_select_auth" ON hub.resource_features;
CREATE POLICY "resource_features_select_auth"
  ON hub.resource_features
  FOR SELECT
  TO authenticated
  USING (hub.is_developer() OR (hub.is_active_member() AND is_active = true));

DROP POLICY IF EXISTS "resource_features_all_dev" ON hub.resource_features;
CREATE POLICY "resource_features_all_dev"
  ON hub.resource_features
  FOR ALL
  TO authenticated
  USING (hub.is_developer())
  WITH CHECK (hub.is_developer());

DROP POLICY IF EXISTS "user_feature_permissions_select_self_or_dev" ON hub.user_feature_permissions;
CREATE POLICY "user_feature_permissions_select_self_or_dev"
  ON hub.user_feature_permissions
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR hub.is_developer());

DROP POLICY IF EXISTS "user_feature_permissions_all_dev" ON hub.user_feature_permissions;
CREATE POLICY "user_feature_permissions_all_dev"
  ON hub.user_feature_permissions
  FOR ALL
  TO authenticated
  USING (hub.is_developer())
  WITH CHECK (hub.is_developer());

-- ----------------------------------------------------------------------------
-- 5. Seed idempotente dos 5 módulos internos do HP ADM
-- ----------------------------------------------------------------------------
INSERT INTO hub.resource_features (
  resource_id,
  feature_key,
  label,
  description,
  default_on,
  display_order,
  is_active
)
SELECT
  r.id,
  f.feature_key,
  f.label,
  f.description,
  f.default_on,
  f.display_order,
  true
FROM hub.resources r
CROSS JOIN (
  VALUES
    ('operational', 'Operacional', 'Alunos, matrículas, turmas, calendário e ata de aula', true, 10),
    ('teachers', 'Professores', 'Cadastro de professores, Pix, contratos e aluguel', false, 20),
    ('billing', 'Cobrança', 'Central de cobrança, boletos e Pix', false, 30),
    ('financial', 'Dashboard Financeiro', 'Caixa Real HP (SSA + Aluguel) e Parceiros', false, 40),
    ('settings', 'Configurações', 'Gateways, OpenRouter, WhatsApp, cursos e equipe', false, 50)
) AS f(feature_key, label, description, default_on, display_order)
WHERE r.slug = 'adm'
ON CONFLICT (resource_id, feature_key) DO NOTHING;
