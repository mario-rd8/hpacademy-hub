import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { hubDb, supabase } from '../services/supabaseClient';
import type { HubProfile } from '../types/database.types';
import { getSafeRedirectUrl, phoneToVirtualEmail } from '../utils/format';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: HubProfile | null;
  isDeveloper: boolean;
  loading: boolean;
  authError: string | null;
  pendingRedirect: string | null;
  signInWithPhone: (phone: string, password: string) => Promise<void>;
  updateOwnPassword: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<HubProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [pendingRedirect] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return getSafeRedirectUrl(params.get('redirect'));
  });

  const resolveProfile = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setAuthError(null);
      return null;
    }

    const { data, error } = await hubDb()
      .from('profiles')
      .select(
        'id, full_name, nickname, whatsapp, email, avatar_url, job_role, must_change_password, is_active, created_at, updated_at'
      )
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('[HP Hub] Erro ao carregar perfil em hub.profiles:', error);
      setAuthError(
        'Não foi possível carregar seu perfil no HP Hub. Verifique se a migration do schema hub foi aplicada.'
      );
      setProfile(null);
      return null;
    }

    if (!data) {
      setAuthError('Sua conta ainda não está cadastrada no HP Hub. Fale com o Mário.');
      setProfile(null);
      return null;
    }

    const loaded = data as HubProfile;
    if (!loaded.is_active) {
      await supabase.auth.signOut();
      setProfile(null);
      setAuthError('Seu acesso ao HP Hub está desativado. Fale com o Mário.');
      return null;
    }

    setAuthError(null);
    setProfile(loaded);
    return loaded;
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      resolveProfile(data.session?.user ?? null).finally(() => {
        if (active) setLoading(false);
      });
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      resolveProfile(nextSession?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [resolveProfile]);

  // Se houver ?redirect=<url> válido e o usuário já estiver logado sem troca obrigatória de senha, redireciona
  useEffect(() => {
    if (!loading && session && profile && !profile.must_change_password && pendingRedirect) {
      window.location.replace(pendingRedirect);
    }
  }, [loading, session, profile, pendingRedirect]);

  async function signInWithPhone(phone: string, password: string) {
    setAuthError(null);
    const email = phoneToVirtualEmail(phone);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      if (error.message.toLowerCase().includes('invalid login')) {
        throw new Error('WhatsApp ou senha inválidos. Verifique seus dados ou peça uma nova senha ao Mário.');
      }
      throw new Error(error.message);
    }

    const loaded = await resolveProfile(data.user ?? null);
    if (!loaded) {
      throw new Error('Seu usuário não está ativo no HP Hub. Fale com o Mário.');
    }
  }

  async function updateOwnPassword(newPassword: string) {
    if (!session?.user) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }

    const { error: profErr } = await hubDb()
      .from('profiles')
      .update({ must_change_password: false })
      .eq('id', session.user.id);

    if (profErr) {
      throw new Error('Senha alterada, mas não foi possível atualizar seu status de primeiro acesso.');
    }

    await resolveProfile(session.user);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  async function refreshProfile() {
    await resolveProfile(session?.user ?? null);
  }

  const isDeveloper = profile?.job_role === 'Desenvolvedor' && profile.is_active;

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        isDeveloper,
        loading,
        authError,
        pendingRedirect,
        signInWithPhone,
        updateOwnPassword,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
