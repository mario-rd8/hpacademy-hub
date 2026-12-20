export type JobRole =
  | 'Desenvolvedor'
  | 'Sócio'
  | 'Administrador'
  | 'Professor'
  | 'Staff';

export const JOB_ROLES: JobRole[] = [
  'Professor',
  'Staff',
  'Administrador',
  'Sócio',
  'Desenvolvedor',
];

export type ResourceCategory = 'app' | 'resource';

export interface HubProfile {
  id: string;
  full_name: string;
  nickname: string;
  whatsapp: string;
  email: string | null;
  avatar_url: string | null;
  job_role: JobRole;
  must_change_password: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface HubResource {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  url: string;
  category: ResourceCategory;
  icon: string;
  accent_color: string;
  show_copy_button: boolean;
  requires_permission: boolean;
  open_in_new_tab: boolean;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface HubUserPermission {
  id: string;
  user_id: string;
  resource_id: string;
  can_access: boolean;
  granted_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface HubResourceFeature {
  id: string;
  resource_id: string;
  feature_key: string;
  label: string;
  description: string | null;
  default_on: boolean;
  display_order: number;
  is_active: boolean;
}

export interface HubUserFeaturePermission {
  id: string;
  user_id: string;
  feature_id: string;
  can_access: boolean;
  granted_by: string | null;
}
