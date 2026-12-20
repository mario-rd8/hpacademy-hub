import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { hubDb, supabase } from '../services/supabaseClient';
import { formatPhoneMask, getInitials } from '../utils/format';

type ProfileTab = 'profile' | 'password';

interface MyProfileModalProps {
  open: boolean;
  initialTab?: ProfileTab;
  onClose: () => void;
}

export function MyProfileModal({
  open,
  initialTab = 'profile',
  onClose,
}: MyProfileModalProps) {
  const { profile, user, refreshProfile, updateOwnPassword } = useAuth();
  const [tab, setTab] = useState<ProfileTab>(initialTab);

  // Dados do perfil
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url || null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Senha
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open || !profile || !user) return null;

  async function handleAvatarUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      setProfileStatus({ type: 'err', text: 'Selecione uma imagem válida (PNG, JPG ou WebP).' });
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setProfileStatus({ type: 'err', text: 'A foto deve ter no máximo 3 MB.' });
      return;
    }

    setUploadingAvatar(true);
    setProfileStatus(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${user.id}/${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('hub-avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw new Error(uploadErr.message);

      const { data: publicData } = supabase.storage.from('hub-avatars').getPublicUrl(filePath);
      setAvatarUrl(publicData.publicUrl);
    } catch (err) {
      setProfileStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível enviar sua foto.',
      });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setProfileStatus(null);

    const cleanFullName = fullName.trim();
    const cleanNickname = nickname.trim() || cleanFullName.split(/\s+/)[0] || '';
    if (!cleanFullName) {
      setProfileStatus({ type: 'err', text: 'Informe seu nome completo.' });
      return;
    }

    setSavingProfile(true);
    try {
      const { error } = await hubDb()
        .from('profiles')
        .update({
          full_name: cleanFullName,
          nickname: cleanNickname,
          email: email.trim() || null,
          avatar_url: avatarUrl,
        })
        .eq('id', user.id);

      if (error) throw new Error(error.message);

      await refreshProfile();
      setProfileStatus({ type: 'ok', text: 'Perfil atualizado com sucesso!' });
    } catch (err) {
      setProfileStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível salvar seu perfil.',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordStatus(null);

    if (newPassword.trim().length < 6) {
      setPasswordStatus({ type: 'err', text: 'A nova senha deve ter pelo menos 6 caracteres.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'err', text: 'As duas senhas não coincidem.' });
      return;
    }

    setSavingPassword(true);
    try {
      await updateOwnPassword(newPassword.trim());
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStatus({ type: 'ok', text: 'Senha atualizada com sucesso!' });
    } catch (err) {
      setPasswordStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível alterar sua senha.',
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#012d63]/65 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 sm:p-7 border border-[#d0d9e6] my-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#eb5b29]">
              Minha Conta
            </span>
            <h2 className="text-lg font-bold text-[#012d63]">Meu Perfil</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#8a94a6] hover:bg-[#f6f7f9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Abas */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#f6f7f9] p-1 border border-[#d0d9e6] mb-5">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'profile'
                ? 'bg-white text-[#012d63] border border-[#d0d9e6]'
                : 'text-[#5a6577] hover:text-[#012d63]'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Dados & Foto
          </button>
          <button
            type="button"
            onClick={() => setTab('password')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'password'
                ? 'bg-white text-[#012d63] border border-[#d0d9e6]'
                : 'text-[#5a6577] hover:text-[#012d63]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Alterar Senha
          </button>
        </div>

        {tab === 'profile' ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {/* Foto de perfil */}
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={nickname || fullName}
                  className="h-16 w-16 rounded-2xl object-cover border border-[#d0d9e6] shrink-0"
                />
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-[#012d63] text-white font-bold text-lg flex items-center justify-center shrink-0">
                  {getInitials(fullName || nickname || 'HP')}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] hover:bg-[#e8edf5] px-3.5 py-2 text-xs font-semibold text-[#012d63] cursor-pointer"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  {avatarUrl ? 'Trocar foto' : 'Enviar foto'}
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                  Nome completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                  Apelido
                </label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                E-mail
              </label>
              <input
                type="email"
                placeholder="seu.email@hpacademy.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Campos informativos (gerenciados pelo Desenvolvedor) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#e5e9f0]">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8a94a6] mb-0.5">
                  WhatsApp de login
                </span>
                <p className="text-xs font-semibold text-[#5a6577]">
                  {formatPhoneMask(profile.whatsapp)}
                </p>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8a94a6] mb-0.5">
                  Função
                </span>
                <p className="text-xs font-semibold text-[#5a6577]">{profile.job_role}</p>
              </div>
            </div>

            {profileStatus && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                  profileStatus.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {profileStatus.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{profileStatus.text}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5a6577] hover:bg-[#f6f7f9] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="submit"
                disabled={savingProfile || uploadingAvatar}
                className="inline-flex items-center gap-2 rounded-xl bg-[#012d63] hover:bg-[#001f47] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Salvar perfil
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSavePassword} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1.5">
                Nova senha
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#8a94a6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Mínimo de 6 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] pl-10 pr-12 py-3 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#8a94a6] hover:text-[#012d63] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1.5">
                Confirmar nova senha
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#8a94a6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Digite novamente"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] pl-10 pr-4 py-3 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {passwordStatus && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                  passwordStatus.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {passwordStatus.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{passwordStatus.text}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5a6577] hover:bg-[#f6f7f9] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-xl bg-[#eb5b29] hover:bg-[#d44d1f] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
              >
                {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Atualizar senha
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
