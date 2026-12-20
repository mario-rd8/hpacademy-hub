import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPhoneMask, isValidBrPhone } from '../utils/format';
import { HeroBackdrop } from './HeroBackdrop';

export function LoginScreen() {
  const { signInWithPhone, authError, pendingRedirect } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const params = new URLSearchParams(window.location.search);
  const unauthorizedModule = params.get('unauthorized') || params.get('module');
  const queryError = params.get('error');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isValidBrPhone(phone)) {
      setError('Digite um número de WhatsApp válido com DDD (ex: (81) 99500-8282).');
      return;
    }

    if (!password.trim()) {
      setError('Digite sua senha de acesso.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPhone(phone, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = error || authError;

  return (
    <div className="min-h-dvh flex flex-col justify-between relative overflow-hidden">
      <HeroBackdrop />

      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          {/* Logo HP Academy + Badge HUB */}
          <div className="flex flex-col items-center mb-8">
            <img
              src="/assets/HPAcademy_horizontal-negativa.svg"
              alt="HP Academy"
              className="h-11 sm:h-12 w-auto mb-3.5"
            />
            <span className="inline-flex items-center gap-2 rounded-full bg-white/12 backdrop-blur-md border border-white/20 px-3.5 py-1 text-[11px] font-bold tracking-[0.16em] uppercase text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#eb5b29]" />
              HP Academy Hub
            </span>
          </div>

          {/* Aviso se veio redirecionado de outro sistema sem permissão */}
          {queryError === 'unauthorized' && (
            <div className="mb-4 rounded-2xl bg-[#eb5b29]/15 backdrop-blur-md border border-[#eb5b29]/40 px-4 py-3 text-xs font-medium text-white flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-[#eb5b29] shrink-0 mt-0.5" />
              <span>
                Você não possui permissão para acessar{' '}
                <strong>{unauthorizedModule ? unauthorizedModule.toUpperCase() : 'este módulo'}</strong>.
                Fale com o Mário para solicitar liberação.
              </span>
            </div>
          )}

          {/* Card de Login (Flat UI limpo igual ao hero do site + hp-adm-v1) */}
          <div className="rounded-3xl bg-white p-6 sm:p-8 border border-[#d0d9e6]">
            <div className="mb-6">
              <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#eb5b29] mb-1">
                Acesso Único
              </span>
              <h1 className="text-xl font-bold text-[#012d63] tracking-tight">
                Entre na sua conta
              </h1>
              <p className="text-sm text-[#5a6577] mt-1">
                Use seu WhatsApp cadastrado e senha para acessar o ecossistema HP Academy.
              </p>
              {pendingRedirect && (
                <p className="mt-2.5 text-[11px] font-medium text-[#012d63] bg-[#f6f7f9] border border-[#d0d9e6] rounded-xl px-3 py-2">
                  Após entrar, você será redirecionado automaticamente para{' '}
                  <span className="font-semibold">{new URL(pendingRedirect).hostname}</span>.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-whatsapp"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1.5"
                >
                  WhatsApp
                </label>
                <div className="relative">
                  <Phone className="h-4 w-4 text-[#8a94a6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-whatsapp"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="(81) 99999-9999"
                    value={phone}
                    onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] pl-10 pr-4 py-3 text-sm font-medium text-[#0f1f38] placeholder:text-[#8a94a6] focus:border-[#012d63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#012d63]/15 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1.5"
                >
                  Senha
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#8a94a6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] pl-10 pr-12 py-3 text-sm font-medium text-[#0f1f38] placeholder:text-[#8a94a6] focus:border-[#012d63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#012d63]/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Mostrar ou ocultar senha"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#8a94a6] hover:text-[#012d63] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {displayError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {displayError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-[#012d63] hover:bg-[#001f47] active:scale-[0.99] text-white font-semibold py-3.5 text-sm tracking-wide uppercase disabled:opacity-60 transition-all cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  'Entrar no Hub'
                )}
              </button>
            </form>

            <p className="text-center text-xs text-[#5a6577] mt-5">
              Esqueceu sua senha? Acione o <strong>Mário</strong> no WhatsApp para receber uma nova senha temporária.
            </p>
          </div>

          <p className="text-center text-xs text-white/65 mt-6">
            hub.hpacademy.com.br · Portal exclusivo da equipe HP Academy
          </p>
        </div>
      </main>

      <footer className="relative z-10 py-4 px-6 flex items-center justify-center">
        <a
          href="https://evaflow.com.br"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 opacity-80 hover:opacity-100 transition-opacity"
        >
          <span className="text-[11px] font-medium text-white/70">Tecnologia</span>
          <img
            src="/assets/EvaFlow-logotipo.svg"
            alt="EvaFlow"
            className="h-3.5 w-auto brightness-0 invert"
          />
        </a>
      </footer>
    </div>
  );
}
