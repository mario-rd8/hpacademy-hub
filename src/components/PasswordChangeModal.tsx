import { useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface PasswordModalProps {
  forced?: boolean;
  onClose?: () => void;
}

export function PasswordChangeModal({ forced = false, onClose }: PasswordModalProps) {
  const { profile, updateOwnPassword, signOut } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.trim().length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('As duas senhas não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      await updateOwnPassword(newPassword.trim());
      setSuccess(true);
      if (!forced && onClose) {
        setTimeout(() => onClose(), 1200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar sua senha.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#012d63]/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 border border-[#d0d9e6]">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-2xl bg-[#eb5b29]/12 text-[#eb5b29] flex items-center justify-center shrink-0">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#012d63]">
                {forced ? 'Defina sua nova senha' : 'Alterar minha senha'}
              </h2>
              <p className="text-xs text-[#5a6577] mt-0.5">
                {forced
                  ? `Olá, ${profile?.nickname || 'equipe'}! Por segurança, crie sua senha pessoal antes de continuar.`
                  : 'Escolha uma nova senha para acessar todo o ecossistema HP Academy.'}
              </p>
            </div>
          </div>

          {!forced && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#8a94a6] hover:bg-[#f6f7f9] hover:text-[#012d63] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Senha atualizada com sucesso!</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {forced ? (
              <button
                type="button"
                onClick={() => signOut()}
                className="text-xs font-semibold text-[#5a6577] hover:text-[#012d63] cursor-pointer"
              >
                Sair da conta
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5a6577] hover:bg-[#f6f7f9] cursor-pointer"
              >
                Cancelar
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#eb5b29] hover:bg-[#d44d1f] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Salvar nova senha
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
