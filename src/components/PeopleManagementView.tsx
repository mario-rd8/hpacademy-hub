import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Search,
  Send,
  Shield,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { hubDb, supabase } from '../services/supabaseClient';
import {
  JOB_ROLES,
  type HubProfile,
  type HubResource,
  type HubResourceFeature,
  type HubUserFeaturePermission,
  type HubUserPermission,
  type JobRole,
} from '../types/database.types';
import { formatPhoneMask, getInitials, isValidBrPhone } from '../utils/format';
import { HeroBackdrop } from './HeroBackdrop';

interface PeopleManagementViewProps {
  onBack: () => void;
}

interface TempPasswordResult {
  title: string;
  nickname: string;
  temporaryPassword: string;
  whatsappSent: boolean;
  whatsappError: string | null;
  whatsappMessage: string;
  whatsappNumber: string;
}

const ROLE_BADGE_STYLES: Record<JobRole, string> = {
  Desenvolvedor: 'bg-[#012d63] text-white border-[#012d63]',
  Sócio: 'bg-[#eb5b29]/12 text-[#eb5b29] border-[#eb5b29]/30',
  Administrador: 'bg-sky-50 text-sky-800 border-sky-200',
  Professor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Staff: 'bg-[#f6f7f9] text-[#5a6577] border-[#d0d9e6]',
};

export function PeopleManagementView({ onBack }: PeopleManagementViewProps) {
  const { session, profile: currentProfile } = useAuth();
  const [people, setPeople] = useState<HubProfile[]>([]);
  const [permissionResources, setPermissionResources] = useState<HubResource[]>([]);
  const [permissionsMap, setPermissionsMap] = useState<Record<string, Record<string, boolean>>>({});
  const [featuresByResource, setFeaturesByResource] = useState<Record<string, HubResourceFeature[]>>({});
  const [featurePermsMap, setFeaturePermsMap] = useState<Record<string, Record<string, boolean>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);

  // Modal Criar / Editar Pessoa
  const [formOpen, setFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<HubProfile | null>(null);
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [jobRole, setJobRole] = useState<JobRole>('Staff');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [tempPasswordInput, setTempPasswordInput] = useState('');
  const [sendWhatsappOnCreate, setSendWhatsappOnCreate] = useState(true);
  const [initialPerms, setInitialPerms] = useState<string[]>([]);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingPerson, setSavingPerson] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal Resultado de Senha Temporária
  const [tempResult, setTempResult] = useState<TempPasswordResult | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    const [profilesRes, resourcesRes, permsRes, featuresRes, featurePermsRes] = await Promise.all([
      hubDb()
        .from('profiles')
        .select(
          'id, full_name, nickname, whatsapp, email, avatar_url, job_role, must_change_password, is_active, created_at, updated_at'
        )
        .order('is_active', { ascending: false })
        .order('full_name', { ascending: true }),
      hubDb()
        .from('resources')
        .select(
          'id, slug, name, description, url, category, icon, accent_color, show_copy_button, requires_permission, open_in_new_tab, display_order, is_active, created_at, updated_at'
        )
        .eq('requires_permission', true)
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('name', { ascending: true }),
      hubDb()
        .from('user_permissions')
        .select('id, user_id, resource_id, can_access, granted_by, created_at, updated_at'),
      hubDb()
        .from('resource_features')
        .select('id, resource_id, feature_key, label, description, default_on, display_order, is_active')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('label', { ascending: true }),
      hubDb()
        .from('user_feature_permissions')
        .select('id, user_id, feature_id, can_access, granted_by'),
    ]);

    if (profilesRes.error) {
      setError(`Erro ao carregar pessoas: ${profilesRes.error.message}`);
    } else {
      setPeople((profilesRes.data || []) as HubProfile[]);
    }

    if (!resourcesRes.error) {
      setPermissionResources((resourcesRes.data || []) as HubResource[]);
    }

    if (!permsRes.error) {
      const nextMap: Record<string, Record<string, boolean>> = {};
      for (const row of (permsRes.data || []) as HubUserPermission[]) {
        if (!nextMap[row.user_id]) nextMap[row.user_id] = {};
        nextMap[row.user_id][row.resource_id] = row.can_access;
      }
      setPermissionsMap(nextMap);
    }

    if (!featuresRes.error) {
      const grouped: Record<string, HubResourceFeature[]> = {};
      for (const feat of (featuresRes.data || []) as HubResourceFeature[]) {
        if (!grouped[feat.resource_id]) grouped[feat.resource_id] = [];
        grouped[feat.resource_id].push(feat);
      }
      setFeaturesByResource(grouped);
    }

    if (!featurePermsRes.error) {
      const nextFMap: Record<string, Record<string, boolean>> = {};
      for (const row of (featurePermsRes.data || []) as HubUserFeaturePermission[]) {
        if (!nextFMap[row.user_id]) nextFMap[row.user_id] = {};
        nextFMap[row.user_id][row.feature_id] = row.can_access;
      }
      setFeaturePermsMap(nextFMap);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openCreateModal() {
    setEditingPerson(null);
    setFullName('');
    setNickname('');
    setWhatsapp('');
    setEmail('');
    setJobRole('Staff');
    setAvatarUrl(null);
    setIsActive(true);
    setTempPasswordInput('');
    setSendWhatsappOnCreate(true);
    setInitialPerms([]);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(person: HubProfile) {
    setEditingPerson(person);
    setFullName(person.full_name);
    setNickname(person.nickname);
    setWhatsapp(formatPhoneMask(person.whatsapp));
    setEmail(person.email || '');
    setJobRole(person.job_role);
    setAvatarUrl(person.avatar_url);
    setIsActive(person.is_active);
    setTempPasswordInput('');
    setFormError(null);
    setFormOpen(true);
  }

  async function handleAvatarUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('Selecione uma imagem válida (PNG, JPG ou WebP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setFormError('A foto deve ter no máximo 3 MB.');
      return;
    }

    setUploadingAvatar(true);
    setFormError(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const folder = editingPerson?.id || 'uploads';
      const filePath = `${folder}/${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('hub-avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw new Error(uploadErr.message);

      const { data: publicData } = supabase.storage.from('hub-avatars').getPublicUrl(filePath);
      setAvatarUrl(publicData.publicUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Falha ao enviar a foto.');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleTogglePermission(userId: string, resourceId: string, nextValue: boolean) {
    const key = `${userId}:${resourceId}`;
    setTogglingKey(key);

    // Atualização otimista
    setPermissionsMap((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || {}),
        [resourceId]: nextValue,
      },
    }));

    const { error: upsertErr } = await hubDb()
      .from('user_permissions')
      .upsert(
        {
          user_id: userId,
          resource_id: resourceId,
          can_access: nextValue,
          granted_by: currentProfile?.id || null,
        },
        { onConflict: 'user_id,resource_id' }
      );

    if (upsertErr) {
      // Reverte em caso de erro
      setPermissionsMap((prev) => ({
        ...prev,
        [userId]: {
          ...(prev[userId] || {}),
          [resourceId]: !nextValue,
        },
      }));
      setError(`Não foi possível atualizar a permissão: ${upsertErr.message}`);
    } else if (nextValue) {
      // Ao habilitar uma ferramenta pela primeira vez, ativa automaticamente os módulos padrão (default_on)
      const resourceFeatures = featuresByResource[resourceId] || [];
      const existingUserFeats = featurePermsMap[userId] || {};
      const hasAnyFeature = resourceFeatures.some((f) => existingUserFeats[f.id]);
      if (!hasAnyFeature) {
        const defaults = resourceFeatures.filter((f) => f.default_on);
        if (defaults.length > 0) {
          setFeaturePermsMap((prev) => {
            const nextUser = { ...(prev[userId] || {}) };
            for (const f of defaults) nextUser[f.id] = true;
            return { ...prev, [userId]: nextUser };
          });
          await hubDb()
            .from('user_feature_permissions')
            .upsert(
              defaults.map((f) => ({
                user_id: userId,
                feature_id: f.id,
                can_access: true,
                granted_by: currentProfile?.id || null,
              })),
              { onConflict: 'user_id,feature_id' }
            );
        }
      }
    }

    setTogglingKey(null);
  }

  async function handleToggleFeaturePermission(
    userId: string,
    featureId: string,
    nextValue: boolean
  ) {
    const key = `feat:${userId}:${featureId}`;
    setTogglingKey(key);

    setFeaturePermsMap((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || {}),
        [featureId]: nextValue,
      },
    }));

    const { error: upsertErr } = await hubDb()
      .from('user_feature_permissions')
      .upsert(
        {
          user_id: userId,
          feature_id: featureId,
          can_access: nextValue,
          granted_by: currentProfile?.id || null,
        },
        { onConflict: 'user_id,feature_id' }
      );

    if (upsertErr) {
      setFeaturePermsMap((prev) => ({
        ...prev,
        [userId]: {
          ...(prev[userId] || {}),
          [featureId]: !nextValue,
        },
      }));
      setError(`Não foi possível atualizar a permissão do módulo: ${upsertErr.message}`);
    }

    setTogglingKey(null);
  }

  async function handleSubmitPerson(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError('Informe o nome completo.');
      return;
    }
    if (!isValidBrPhone(whatsapp)) {
      setFormError('Informe um WhatsApp válido com DDD (ex: (81) 99999-9999).');
      return;
    }

    setSavingPerson(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token || ''}`,
      };

      if (editingPerson) {
        const resp = await fetch(`/api/admin/users/${editingPerson.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            full_name: fullName.trim(),
            nickname: nickname.trim() || fullName.trim().split(/\s+/)[0],
            whatsapp,
            email: email.trim() || null,
            avatar_url: avatarUrl,
            job_role: jobRole,
            is_active: isActive,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data?.error || 'Não foi possível salvar as alterações.');

        await loadAll();
        setFormOpen(false);
      } else {
        const resp = await fetch('/api/admin/users', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            full_name: fullName.trim(),
            nickname: nickname.trim() || fullName.trim().split(/\s+/)[0],
            whatsapp,
            email: email.trim() || null,
            avatar_url: avatarUrl,
            job_role: jobRole,
            temporary_password: tempPasswordInput.trim() || undefined,
            permission_resource_ids: initialPerms,
            send_whatsapp: sendWhatsappOnCreate,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data?.error || 'Não foi possível cadastrar a pessoa.');

        await loadAll();
        setFormOpen(false);
        setTempResult({
          title: 'Pessoa cadastrada com sucesso!',
          nickname: nickname.trim() || fullName.trim().split(/\s+/)[0],
          temporaryPassword: data.temporary_password,
          whatsappSent: Boolean(data.whatsapp_sent),
          whatsappError: data.whatsapp_error || null,
          whatsappMessage: data.whatsapp_message,
          whatsappNumber: data.whatsapp_number,
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar.');
    } finally {
      setSavingPerson(false);
    }
  }

  async function handleSendTempPassword(person: HubProfile) {
    const confirmed = window.confirm(
      `Gerar e enviar uma nova senha temporária no WhatsApp de ${person.nickname} (${formatPhoneMask(person.whatsapp)})?`
    );
    if (!confirmed) return;

    setResettingUserId(person.id);
    setError(null);
    try {
      const resp = await fetch(`/api/admin/users/${person.id}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token || ''}`,
        },
        body: JSON.stringify({ send_whatsapp: true }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || 'Não foi possível gerar a nova senha.');

      await loadAll();
      setTempResult({
        title: 'Nova senha temporária gerada!',
        nickname: person.nickname,
        temporaryPassword: data.temporary_password,
        whatsappSent: Boolean(data.whatsapp_sent),
        whatsappError: data.whatsapp_error || null,
        whatsappMessage: data.whatsapp_message,
        whatsappNumber: data.whatsapp_number,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar nova senha.');
    } finally {
      setResettingUserId(null);
    }
  }

  async function handleCopyTempMessage() {
    if (!tempResult) return;
    try {
      await navigator.clipboard.writeText(tempResult.whatsappMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      window.prompt('Copie a mensagem:', tempResult.whatsappMessage);
    }
  }

  const filteredPeople = people.filter((p) => {
    if (roleFilter !== 'ALL' && p.job_role !== roleFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.nickname.toLowerCase().includes(q) ||
      p.whatsapp.includes(q.replace(/\D/g, '') || q) ||
      (p.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-hidden">
      <HeroBackdrop />

      {/* Header */}
      <header className="relative z-30 border-b border-white/15 bg-[#012d63]/45 backdrop-blur-md">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar ao Hub
            </button>
            <div className="hidden sm:block">
              <h1 className="text-base font-bold text-white leading-tight">Gestão de Pessoas</h1>
              <p className="text-[11px] text-white/70">
                Cadastros, acessos por ferramenta e senhas temporárias
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-full bg-[#eb5b29] hover:bg-[#d44d1f] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Nova Pessoa
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-5 sm:px-8 py-8 sm:py-10">
        {/* Filtros */}
        <div className="rounded-3xl bg-white border border-[#d0d9e6] p-4 sm:p-5 mb-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8a94a6] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, apelido, WhatsApp ou e-mail..."
              className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] pl-10 pr-4 py-2.5 text-sm text-[#0f1f38] placeholder:text-[#8a94a6] focus:border-[#012d63] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
          >
            <option value="ALL">Todas as funções</option>
            {JOB_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="mb-5 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-5 py-2.5 text-sm text-white backdrop-blur-md">
              <Loader2 className="h-4 w-4 animate-spin text-[#eb5b29]" />
              Carregando equipe...
            </div>
          </div>
        ) : filteredPeople.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#d0d9e6] p-10 text-center">
            <p className="text-sm font-bold text-[#012d63]">Nenhuma pessoa encontrada.</p>
            <p className="text-xs text-[#5a6577] mt-1">
              Ajuste o filtro ou clique em "Nova Pessoa" para cadastrar alguém da equipe.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPeople.map((person) => {
              const isDevPerson = person.job_role === 'Desenvolvedor';
              const isResetting = resettingUserId === person.id;

              return (
                <div
                  key={person.id}
                  className={`rounded-3xl bg-white border border-[#d0d9e6] p-5 sm:p-6 transition-opacity ${
                    !person.is_active ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Identidade da Pessoa */}
                    <div className="flex items-center gap-4 min-w-0">
                      {person.avatar_url ? (
                        <img
                          src={person.avatar_url}
                          alt={person.full_name}
                          className="h-14 w-14 rounded-2xl object-cover border border-[#d0d9e6] shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-2xl bg-[#012d63] text-white font-bold text-base flex items-center justify-center shrink-0">
                          {getInitials(person.full_name)}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-[#012d63] truncate">
                            {person.full_name}
                          </h2>
                          <span className="text-xs font-medium text-[#5a6577]">
                            ({person.nickname})
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              ROLE_BADGE_STYLES[person.job_role]
                            }`}
                          >
                            {person.job_role}
                          </span>
                          {!person.is_active && (
                            <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-red-700">
                              Inativo
                            </span>
                          )}
                          {person.must_change_password && person.is_active && (
                            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              1º acesso pendente
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-[#5a6577]">
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-[#012d63]" />
                            {formatPhoneMask(person.whatsapp)}
                          </span>
                          {person.email && (
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <Mail className="h-3.5 w-3.5 text-[#012d63]" />
                              {person.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ações da Pessoa */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isResetting}
                        onClick={() => handleSendTempPassword(person)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#eb5b29]/35 bg-[#eb5b29]/8 hover:bg-[#eb5b29] text-[#eb5b29] hover:text-white px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {isResetting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <KeyRound className="h-3.5 w-3.5" />
                        )}
                        Enviar nova senha temporária
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(person)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] hover:bg-[#e8edf5] text-[#012d63] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    </div>
                  </div>

                  {/* Checkboxes de Acesso às Ferramentas do Hub + Sub-módulos */}
                  <div className="mt-4 pt-4 border-t border-[#e5e9f0] space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mr-1">
                        <Shield className="h-3.5 w-3.5 text-[#012d63]" />
                        Acessos:
                      </span>

                      {isDevPerson ? (
                        <span className="text-xs font-semibold text-[#012d63] bg-[#012d63]/8 border border-[#012d63]/20 rounded-xl px-3 py-1">
                          Acesso total a todas as ferramentas, módulos e gestão do Hub
                        </span>
                      ) : permissionResources.length === 0 ? (
                        <span className="text-xs text-[#8a94a6]">
                          Nenhuma ferramenta com controle de permissão cadastrada.
                        </span>
                      ) : (
                        permissionResources.map((res) => {
                          const checked = Boolean(permissionsMap[person.id]?.[res.id]);
                          const isBusy = togglingKey === `${person.id}:${res.id}`;
                          return (
                            <label
                              key={res.id}
                              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer select-none ${
                                checked
                                  ? 'border-[#012d63] bg-[#012d63]/6 text-[#012d63]'
                                  : 'border-[#d0d9e6] bg-[#f6f7f9] text-[#5a6577] hover:border-[#012d63]/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isBusy}
                                onChange={(e) =>
                                  handleTogglePermission(person.id, res.id, e.target.checked)
                                }
                                className="h-4 w-4 rounded accent-[#012d63] cursor-pointer"
                              />
                              <span>{res.name}</span>
                            </label>
                          );
                        })
                      )}
                    </div>

                    {/* Sub-checkboxes de módulos internos para ferramentas marcadas */}
                    {!isDevPerson &&
                      permissionResources.map((res) => {
                        const hasTool = Boolean(permissionsMap[person.id]?.[res.id]);
                        const features = featuresByResource[res.id] || [];
                        if (!hasTool || features.length === 0) return null;

                        return (
                          <div
                            key={`sub-${res.id}`}
                            className="rounded-2xl bg-[#f6f7f9] border border-[#e5e9f0] px-3.5 py-2.5 flex flex-wrap items-center gap-2"
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5a6577] mr-1">
                              Módulos {res.name}:
                            </span>
                            {features.map((feat) => {
                              const featChecked = Boolean(featurePermsMap[person.id]?.[feat.id]);
                              const featBusy = togglingKey === `feat:${person.id}:${feat.id}`;
                              return (
                                <label
                                  key={feat.id}
                                  title={feat.description || feat.label}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer select-none ${
                                    featChecked
                                      ? 'border-[#eb5b29]/45 bg-white text-[#012d63]'
                                      : 'border-[#d0d9e6] bg-white/60 text-[#5a6577] hover:border-[#012d63]/35'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={featChecked}
                                    disabled={featBusy}
                                    onChange={(e) =>
                                      handleToggleFeaturePermission(
                                        person.id,
                                        feat.id,
                                        e.target.checked
                                      )
                                    }
                                    className="h-3.5 w-3.5 rounded accent-[#eb5b29] cursor-pointer"
                                  />
                                  <span>{feat.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        );
                      })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal Criar / Editar Pessoa */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#012d63]/65 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 sm:p-7 border border-[#d0d9e6] my-auto">
            <div className="flex items-center justify-between mb-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#eb5b29]">
                  Gestão de Pessoas
                </span>
                <h2 className="text-lg font-bold text-[#012d63]">
                  {editingPerson ? `Editar ${editingPerson.nickname}` : 'Cadastrar Nova Pessoa'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-[#8a94a6] hover:bg-[#f6f7f9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPerson} className="space-y-4">
              {/* Foto de Perfil */}
              <div className="flex items-center gap-4">
                <div className="relative">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Foto de perfil"
                      className="h-16 w-16 rounded-2xl object-cover border border-[#d0d9e6]"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-2xl bg-[#f6f7f9] border border-[#d0d9e6] text-[#012d63] font-bold text-lg flex items-center justify-center">
                      {getInitials(fullName || nickname || 'HP')}
                    </div>
                  )}
                </div>

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] hover:bg-[#e8edf5] px-3.5 py-2 text-xs font-semibold text-[#012d63] cursor-pointer"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    {avatarUrl ? 'Trocar foto' : 'Enviar foto'}
                  </button>
                  <p className="text-[11px] text-[#8a94a6] mt-1">PNG, JPG ou WebP até 3 MB.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Maria Clara Silva"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                    Apelido *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Como prefere ser chamado(a)"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                    WhatsApp (login) *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="(81) 99999-9999"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatPhoneMask(e.target.value))}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    placeholder="nome@hpacademy.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                    Função *
                  </label>
                  <select
                    value={jobRole}
                    onChange={(e) => setJobRole(e.target.value as JobRole)}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                  >
                    {JOB_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                {editingPerson ? (
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#0f1f38] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#012d63]"
                      />
                      Pessoa ativa no HP Hub
                    </label>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                      Senha temporária (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Deixe vazio para gerar automática"
                      value={tempPasswordInput}
                      onChange={(e) => setTempPasswordInput(e.target.value)}
                      className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {!editingPerson && jobRole !== 'Desenvolvedor' && permissionResources.length > 0 && (
                <div className="pt-2 border-t border-[#e5e9f0]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-2">
                    Ferramentas liberadas no 1º acesso
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {permissionResources.map((res) => {
                      const checked = initialPerms.includes(res.id);
                      return (
                        <label
                          key={res.id}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            checked
                              ? 'border-[#012d63] bg-[#012d63]/6 text-[#012d63]'
                              : 'border-[#d0d9e6] bg-[#f6f7f9] text-[#5a6577]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setInitialPerms((prev) =>
                                e.target.checked
                                  ? [...prev, res.id]
                                  : prev.filter((id) => id !== res.id)
                              );
                            }}
                            className="h-4 w-4 rounded accent-[#012d63]"
                          />
                          {res.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {!editingPerson && (
                <label className="flex items-center gap-2.5 text-xs font-medium text-[#0f1f38] pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendWhatsappOnCreate}
                    onChange={(e) => setSendWhatsappOnCreate(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#eb5b29]"
                  />
                  Enviar link de acesso e senha temporária no WhatsApp automaticamente
                </label>
              )}

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#e5e9f0]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5a6577] hover:bg-[#f6f7f9] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPerson}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#012d63] hover:bg-[#001f47] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
                >
                  {savingPerson && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingPerson ? 'Salvar alterações' : 'Cadastrar pessoa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Resultado de Senha Temporária (Envio WhatsApp + Cópia rápida) */}
      {tempResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#012d63]/65 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 border border-[#d0d9e6]">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#012d63]">{tempResult.title}</h3>
                  <p className="text-xs text-[#5a6577]">
                    {tempResult.nickname} precisará criar uma nova senha ao entrar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTempResult(null)}
                className="p-1.5 rounded-lg text-[#8a94a6] hover:bg-[#f6f7f9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#f6f7f9] border border-[#d0d9e6] p-4 mb-4 text-center">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5a6577]">
                Senha Temporária
              </span>
              <p className="text-2xl font-extrabold font-mono text-[#012d63] tracking-wider mt-1">
                {tempResult.temporaryPassword}
              </p>
            </div>

            {tempResult.whatsappSent ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-700 flex items-center gap-2 mb-4">
                <Send className="h-4 w-4 shrink-0" />
                <span>Mensagem enviada automaticamente para o WhatsApp de {tempResult.nickname}!</span>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-medium text-amber-800 mb-4">
                Não foi possível disparar automaticamente pelo WhatsApp
                {tempResult.whatsappError ? ` (${tempResult.whatsappError})` : ''}. Envie em 1 clique abaixo:
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleCopyTempMessage}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] hover:bg-[#e8edf5] px-4 py-2.5 text-xs font-semibold text-[#012d63] cursor-pointer"
              >
                {copiedMsg ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedMsg ? 'Copiado!' : 'Copiar mensagem'}
              </button>

              <a
                href={`https://wa.me/${tempResult.whatsappNumber}?text=${encodeURIComponent(
                  tempResult.whatsappMessage
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb857] px-4 py-2.5 text-xs font-bold text-white transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                Abrir no WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
