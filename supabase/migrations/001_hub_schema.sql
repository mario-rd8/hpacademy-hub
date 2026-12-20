-- ============================================================================
-- HP Academy Hub — Migration 001: Schema `hub`, Tabelas, RLS, Storage & Backfill
-- Padrão BD-Perfect: 100% idempotente, RLS ativo desde a criação, UPSERT atômico.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS hub;

GRANT USAGE ON SCHEMA hub TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 1. Função utilitária de updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION hub.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Tabela hub.profiles (Perfis de pessoas do ecossistema HP Academy)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hub.profiles (
  id                   uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name            text NOT NULL,
  nickname             text NOT NULL,
  whatsapp             text NOT NULL UNIQUE,
  email                text,
  avatar_url           text,
  job_role             text NOT NULL DEFAULT 'Staff'
                         CHECK (job_role IN ('Desenvolvedor', 'Sócio', 'Administrador', 'Professor', 'Staff')),
  must_change_password boolean NOT NULL DEFAULT false,
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_hub_profiles_updated_at ON hub.profiles;
CREATE TRIGGER trg_hub_profiles_updated_at
  BEFORE UPDATE ON hub.profiles
  FOR EACH ROW EXECUTE FUNCTION hub.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Tabela hub.resources (Catálogo Dinâmico: Aplicativos + Outros Recursos)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hub.resources (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                text NOT NULL UNIQUE,
  name                text NOT NULL,
  description         text,
  url                 text NOT NULL,
  category            text NOT NULL DEFAULT 'app'
                        CHECK (category IN ('app', 'resource')),
  icon                text NOT NULL DEFAULT 'Globe',
  accent_color        text NOT NULL DEFAULT '#012d63',
  show_copy_button    boolean NOT NULL DEFAULT false,
  requires_permission boolean NOT NULL DEFAULT false,
  open_in_new_tab     boolean NOT NULL DEFAULT true,
  display_order       integer NOT NULL DEFAULT 0,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_hub_resources_updated_at ON hub.resources;
CREATE TRIGGER trg_hub_resources_updated_at
  BEFORE UPDATE ON hub.resources
  FOR EACH ROW EXECUTE FUNCTION hub.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_hub_resources_category_order
  ON hub.resources (category, display_order, name);

-- ----------------------------------------------------------------------------
-- 4. Tabela hub.user_permissions (Checkboxes de acesso por pessoa x ferramenta)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hub.user_permissions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES hub.profiles(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES hub.resources(id) ON DELETE CASCADE,
  can_access  boolean NOT NULL DEFAULT true,
  granted_by  uuid REFERENCES hub.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hub_user_permissions UNIQUE (user_id, resource_id)
);

DROP TRIGGER IF EXISTS trg_hub_user_permissions_updated_at ON hub.user_permissions;
CREATE TRIGGER trg_hub_user_permissions_updated_at
  BEFORE UPDATE ON hub.user_permissions
  FOR EACH ROW EXECUTE FUNCTION hub.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_hub_user_permissions_user
  ON hub.user_permissions (user_id);

-- ----------------------------------------------------------------------------
-- 5. Funções auxiliares SECURITY DEFINER (sem recursão em RLS + RPC para ADM/CRM)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION hub.is_developer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = hub, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hub.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true
      AND p.job_role = 'Desenvolvedor'
  );
$$;

CREATE OR REPLACE FUNCTION hub.is_active_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = hub, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hub.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION hub.current_user_job_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = hub, public
AS $$
  SELECT p.job_role
  FROM hub.profiles p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION hub.current_user_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = hub, public
AS $$
  SELECT p.is_active
  FROM hub.profiles p
  WHERE p.id = auth.uid();
$$;

-- RPC única para ADM, CRM e outros apps validarem permissão de acesso por slug
CREATE OR REPLACE FUNCTION hub.has_access(p_resource_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = hub, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hub.profiles p
    JOIN hub.resources r
      ON r.slug = p_resource_slug
     AND r.is_active = true
    WHERE p.id = auth.uid()
      AND p.is_active = true
      AND (
        p.job_role = 'Desenvolvedor'
        OR r.requires_permission = false
        OR EXISTS (
          SELECT 1
          FROM hub.user_permissions up
          WHERE up.user_id = p.id
            AND up.resource_id = r.id
            AND up.can_access = true
        )
      )
  );
$$;

GRANT EXECUTE ON FUNCTION hub.is_developer() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION hub.is_active_member() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION hub.current_user_job_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION hub.current_user_is_active() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION hub.has_access(text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Grants de tabelas
-- ----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA hub TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA hub
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) ativo em todas as tabelas
-- ----------------------------------------------------------------------------
ALTER TABLE hub.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE hub.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE hub.user_permissions ENABLE ROW LEVEL SECURITY;

-- Policies: hub.profiles
DROP POLICY IF EXISTS "profiles_select_self_or_dev" ON hub.profiles;
CREATE POLICY "profiles_select_self_or_dev"
  ON hub.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR hub.is_developer());

DROP POLICY IF EXISTS "profiles_update_self_safe" ON hub.profiles;
CREATE POLICY "profiles_update_self_safe"
  ON hub.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() AND is_active = true)
  WITH CHECK (
    id = auth.uid()
    AND job_role = hub.current_user_job_role()
    AND is_active = hub.current_user_is_active()
  );

DROP POLICY IF EXISTS "profiles_all_dev" ON hub.profiles;
CREATE POLICY "profiles_all_dev"
  ON hub.profiles
  FOR ALL
  TO authenticated
  USING (hub.is_developer())
  WITH CHECK (hub.is_developer());

-- Policies: hub.resources
DROP POLICY IF EXISTS "resources_select_authorized" ON hub.resources;
CREATE POLICY "resources_select_authorized"
  ON hub.resources
  FOR SELECT
  TO authenticated
  USING (
    hub.is_developer()
    OR (
      hub.is_active_member()
      AND is_active = true
      AND (
        requires_permission = false
        OR EXISTS (
          SELECT 1
          FROM hub.user_permissions up
          WHERE up.user_id = auth.uid()
            AND up.resource_id = hub.resources.id
            AND up.can_access = true
        )
      )
    )
  );

DROP POLICY IF EXISTS "resources_all_dev" ON hub.resources;
CREATE POLICY "resources_all_dev"
  ON hub.resources
  FOR ALL
  TO authenticated
  USING (hub.is_developer())
  WITH CHECK (hub.is_developer());

-- Policies: hub.user_permissions
DROP POLICY IF EXISTS "permissions_select_self_or_dev" ON hub.user_permissions;
CREATE POLICY "permissions_select_self_or_dev"
  ON hub.user_permissions
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR hub.is_developer());

DROP POLICY IF EXISTS "permissions_all_dev" ON hub.user_permissions;
CREATE POLICY "permissions_all_dev"
  ON hub.user_permissions
  FOR ALL
  TO authenticated
  USING (hub.is_developer())
  WITH CHECK (hub.is_developer());

-- ----------------------------------------------------------------------------
-- 8. Storage Bucket para fotos de perfil (hub-avatars)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('hub-avatars', 'hub-avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "hub_avatars_public_read" ON storage.objects;
CREATE POLICY "hub_avatars_public_read"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'hub-avatars');

DROP POLICY IF EXISTS "hub_avatars_auth_write" ON storage.objects;
CREATE POLICY "hub_avatars_auth_write"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'hub-avatars'
    AND (hub.is_developer() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "hub_avatars_auth_update" ON storage.objects;
CREATE POLICY "hub_avatars_auth_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'hub-avatars'
    AND (hub.is_developer() OR (storage.foldername(name))[1] = auth.uid()::text)
  )
  WITH CHECK (
    bucket_id = 'hub-avatars'
    AND (hub.is_developer() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "hub_avatars_dev_delete" ON storage.objects;
CREATE POLICY "hub_avatars_dev_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'hub-avatars'
    AND (hub.is_developer() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

-- ----------------------------------------------------------------------------
-- 9. Backfill idempotente dos usuários já existentes (auth.users + crm.profiles)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  has_crm_profiles boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'crm'
      AND table_name = 'profiles'
  ) INTO has_crm_profiles;

  IF has_crm_profiles THEN
    INSERT INTO hub.profiles (
      id,
      full_name,
      nickname,
      whatsapp,
      email,
      avatar_url,
      job_role,
      must_change_password,
      is_active
    )
    SELECT
      u.id,
      COALESCE(NULLIF(trim(cp.full_name), ''), NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe HP') AS full_name,
      split_part(
        COALESCE(NULLIF(trim(cp.full_name), ''), NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe'),
        ' ',
        1
      ) AS nickname,
      CASE
        WHEN length(COALESCE(
          NULLIF(regexp_replace(COALESCE(cp.phone, ''), '\D', '', 'g'), ''),
          NULLIF(regexp_replace(split_part(COALESCE(u.email, ''), '@', 1), '\D', '', 'g'), '')
        )) IN (10, 11)
        THEN '55' || COALESCE(
          NULLIF(regexp_replace(COALESCE(cp.phone, ''), '\D', '', 'g'), ''),
          NULLIF(regexp_replace(split_part(COALESCE(u.email, ''), '@', 1), '\D', '', 'g'), '')
        )
        ELSE COALESCE(
          NULLIF(regexp_replace(COALESCE(cp.phone, ''), '\D', '', 'g'), ''),
          NULLIF(regexp_replace(split_part(COALESCE(u.email, ''), '@', 1), '\D', '', 'g'), ''),
          u.id::text
        )
      END AS whatsapp,
      CASE
        WHEN cp.email IS NOT NULL AND cp.email NOT LIKE '%@hpacademy.crm' THEN cp.email
        WHEN u.email IS NOT NULL AND u.email NOT LIKE '%@hpacademy.crm' THEN u.email
        ELSE NULL
      END AS email,
      cp.avatar_url,
      CASE
        WHEN lower(COALESCE(cp.full_name, u.raw_user_meta_data->>'full_name', '')) LIKE '%mário%'
          OR lower(COALESCE(cp.full_name, u.raw_user_meta_data->>'full_name', '')) LIKE '%mario%'
          THEN 'Desenvolvedor'
        WHEN lower(COALESCE(cp.role, '')) IN ('admin', 'administrador')
          THEN 'Administrador'
        ELSE 'Staff'
      END AS job_role,
      false,
      true
    FROM auth.users u
    LEFT JOIN crm.profiles cp ON cp.id = u.id
    WHERE u.deleted_at IS NULL
    ON CONFLICT (id) DO NOTHING;
  ELSE
    INSERT INTO hub.profiles (
      id,
      full_name,
      nickname,
      whatsapp,
      email,
      job_role,
      must_change_password,
      is_active
    )
    SELECT
      u.id,
      COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe HP') AS full_name,
      split_part(COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), 'Equipe'), ' ', 1) AS nickname,
      COALESCE(
        NULLIF(regexp_replace(split_part(COALESCE(u.email, ''), '@', 1), '\D', '', 'g'), ''),
        u.id::text
      ) AS whatsapp,
      CASE
        WHEN u.email IS NOT NULL AND u.email NOT LIKE '%@hpacademy.crm' THEN u.email
        ELSE NULL
      END AS email,
      CASE
        WHEN lower(COALESCE(u.raw_user_meta_data->>'full_name', '')) LIKE '%mário%'
          OR lower(COALESCE(u.raw_user_meta_data->>'full_name', '')) LIKE '%mario%'
          THEN 'Desenvolvedor'
        ELSE 'Staff'
      END AS job_role,
      false,
      true
    FROM auth.users u
    WHERE u.deleted_at IS NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
