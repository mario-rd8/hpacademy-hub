import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HeroBackdrop } from './components/HeroBackdrop';
import { HubHomePage } from './components/HubHomePage';
import { LoginScreen } from './components/LoginScreen';
import { PasswordChangeModal } from './components/PasswordChangeModal';
import { PeopleManagementView } from './components/PeopleManagementView';

type ActiveView = 'home' | 'people';

function HubAppShell() {
  const { session, profile, isDeveloper, loading } = useAuth();
  const [view, setView] = useState<ActiveView>('home');

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center relative overflow-hidden">
        <HeroBackdrop />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <img
            src="/assets/HPAcademy_horizontal-negativa.svg"
            alt="HP Academy"
            className="h-10 w-auto"
          />
          <div className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/20 px-4 py-2 text-xs font-medium text-white backdrop-blur-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#eb5b29]" />
            Verificando sua sessão...
          </div>
        </div>
      </div>
    );
  }

  // Página 100% protegida: se não estiver logado ou sem perfil ativo, exibe Login Único
  if (!session || !profile) {
    return <LoginScreen />;
  }

  // Primeiro acesso ou reset de senha pelo Mário: exige troca de senha antes de usar o Hub
  if (profile.must_change_password) {
    return (
      <div className="min-h-dvh relative overflow-hidden">
        <HeroBackdrop />
        <PasswordChangeModal forced />
      </div>
    );
  }

  if (view === 'people' && isDeveloper) {
    return <PeopleManagementView onBack={() => setView('home')} />;
  }

  return <HubHomePage onOpenPeople={() => setView('people')} />;
}

export function App() {
  return (
    <AuthProvider>
      <HubAppShell />
    </AuthProvider>
  );
}

export default App;
