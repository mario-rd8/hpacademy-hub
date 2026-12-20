import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Lightbulb,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { hubDb } from '../services/supabaseClient';
import type { HubResource } from '../types/database.types';
import { getInitials } from '../utils/format';
import { HeroBackdrop } from './HeroBackdrop';
import { IdeaModal } from './IdeaModal';
import { PasswordChangeModal } from './PasswordChangeModal';
import { ResourceIcon } from './ResourceIcon';
import { ResourceModal } from './ResourceModal';

interface HubHomePageProps {
  onOpenPeople: () => void;
}

export function HubHomePage({ onOpenPeople }: HubHomePageProps) {
  const { profile, isDeveloper, signOut } = useAuth();
  const [resources, setResources] = useState<HubResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ideaOpen, setIdeaOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<HubResource | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);

  const fetchResources = useCallback(async () => {
    setLoadError(null);
    const { data, error } = await hubDb()
      .from('resources')
      .select(
        'id, slug, name, description, url, category, icon, accent_color, show_copy_button, requires_permission, open_in_new_tab, display_order, is_active, created_at, updated_at'
      )
      .order('display_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      setLoadError(`Não foi possível carregar os recursos do Hub: ${error.message}`);
    } else {
      setResources((data || []) as HubResource[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleCopyLink(item: HubResource) {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => {
        setCopiedId((current) => (current === item.id ? null : current));
      }, 1800);
    } catch {
      window.prompt('Copie o link abaixo:', item.url);
    }
  }

  function handleScrollTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const apps = resources.filter((r) => r.category === 'app');
  const otherResources = resources.filter((r) => r.category === 'resource');

  return (
    <div id="top" className="min-h-dvh flex flex-col relative overflow-x-hidden">
      <HeroBackdrop />

      {/* Header */}
      <header className="relative z-30 border-b border-white/15 bg-[#012d63]/35 backdrop-blur-md">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
          {/* Logotipo HP Academy */}
          <div className="flex items-center gap-3">
            <img
              src="/assets/HPAcademy_horizontal-negativa.svg"
              alt="HP Academy"
              className="h-8 sm:h-9 w-auto"
            />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#eb5b29]" />
              HUB
            </span>
          </div>

          {/* Ações à direita */}
          <div className="flex items-center gap-2 sm:gap-3">
            {isDeveloper && (
              <>
                <button
                  type="button"
                  onClick={onOpenPeople}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5 text-[#eb5b29]" />
                  <span className="hidden md:inline">Gestão de Pessoas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingResource(null);
                    setResourceModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#eb5b29] hover:bg-[#d44d1f] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Novo Recurso</span>
                </button>
              </>
            )}

            {/* Pílula do Usuário Logado (estilo Portal do Aluno do site) */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 pl-1.5 pr-3 py-1.5 text-white transition-colors cursor-pointer"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.nickname}
                    className="h-7 w-7 rounded-full object-cover border border-white/30"
                  />
                ) : (
                  <span className="h-7 w-7 rounded-full bg-[#eb5b29] text-white text-[11px] font-bold flex items-center justify-center">
                    {getInitials(profile?.full_name || profile?.nickname || 'HP')}
                  </span>
                )}
                <span className="text-xs font-semibold max-w-[110px] truncate">
                  {profile?.nickname || 'Equipe'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-white/75" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#d0d9e6] p-2 text-[#0f1f38] z-40">
                  <div className="px-3 py-2.5 border-b border-[#e5e9f0]">
                    <p className="text-xs font-bold text-[#012d63] truncate">
                      {profile?.full_name}
                    </p>
                    <p className="text-[11px] text-[#5a6577] truncate mt-0.5">
                      {profile?.job_role}
                      {profile?.email ? ` · ${profile.email}` : ''}
                    </p>
                  </div>

                  {isDeveloper && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenPeople();
                      }}
                      className="w-full mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#0f1f38] hover:bg-[#f6f7f9] transition-colors cursor-pointer md:hidden"
                    >
                      <Users className="h-3.5 w-3.5 text-[#012d63]" />
                      Gestão de Pessoas
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setPasswordModalOpen(true);
                    }}
                    className="w-full mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#0f1f38] hover:bg-[#f6f7f9] transition-colors cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#012d63]" />
                    Alterar minha senha
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sair do Hub
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal On-Page */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-5 sm:px-8 py-10 sm:py-14 flex flex-col">
        {/* Saudação sutil */}
        <div className="mb-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#eb5b29] px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white mb-3">
            Ecossistema HP Academy
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
            Olá, <span className="underline decoration-[#eb5b29] decoration-4 underline-offset-4">{profile?.nickname || 'equipe'}</span>.
          </h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-xl">
            Acesse os sistemas internos e compartilhe os links oficiais da HP Academy em um só lugar.
          </p>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/12 border border-white/20 px-5 py-2.5 text-sm font-medium text-white backdrop-blur-md">
              <Loader2 className="h-4 w-4 animate-spin text-[#eb5b29]" />
              Carregando recursos...
            </div>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-sm text-red-700">
            {loadError}
          </div>
        ) : (
          <div className="space-y-12 flex-1">
            {/* BLOCO 1 — APLICATIVOS */}
            <section aria-labelledby="section-apps">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-3">
                  <span className="h-5 w-1 rounded-full bg-[#eb5b29]" />
                  <h2
                    id="section-apps"
                    className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] text-white"
                  >
                    Aplicativos
                  </h2>
                </div>
              </div>

              {apps.length === 0 ? (
                <div className="rounded-3xl bg-white/95 border border-[#d0d9e6] p-8 text-center">
                  <p className="text-sm font-semibold text-[#012d63]">
                    Nenhum aplicativo liberado para a sua conta ainda.
                  </p>
                  <p className="text-xs text-[#5a6577] mt-1">
                    Fale com o Mário caso precise de acesso ao CRM, ADM ou Portal do Aluno.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {apps.map((app) => (
                    <div
                      key={app.id}
                      className={`group relative rounded-3xl bg-white border border-[#d0d9e6] hover:border-[#eb5b29] transition-all flex flex-col justify-between p-6 sm:p-7 min-h-[176px] ${
                        !app.is_active ? 'opacity-65' : ''
                      }`}
                    >
                      {isDeveloper && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditingResource(app);
                            setResourceModalOpen(true);
                          }}
                          title="Editar aplicativo"
                          className="absolute top-4 right-4 z-10 p-2 rounded-xl bg-[#f6f7f9] text-[#5a6577] hover:text-[#012d63] hover:bg-[#e8edf5] transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <a
                        href={app.url}
                        target={app.open_in_new_tab ? '_blank' : '_self'}
                        rel={app.open_in_new_tab ? 'noopener noreferrer' : undefined}
                        className="flex flex-col justify-between h-full focus:outline-none"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div
                            className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                            style={{
                              backgroundColor: `${app.accent_color}14`,
                              color: app.accent_color,
                            }}
                          >
                            <ResourceIcon name={app.icon} className="h-6 w-6" />
                          </div>
                          {!app.is_active && (
                            <span className="rounded-full bg-[#f6f7f9] border border-[#d0d9e6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5a6577] mr-9">
                              Inativo
                            </span>
                          )}
                        </div>

                        <div className="mt-5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xl sm:text-2xl font-extrabold text-[#012d63] tracking-tight group-hover:text-[#eb5b29] transition-colors">
                              {app.name}
                            </h3>
                            <span className="h-8 w-8 rounded-full bg-[#f6f7f9] group-hover:bg-[#012d63] text-[#012d63] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                              <ArrowUpRight className="h-4 w-4" />
                            </span>
                          </div>
                          {app.description && (
                            <p className="text-xs text-[#5a6577] mt-1.5 leading-relaxed line-clamp-2">
                              {app.description}
                            </p>
                          )}
                        </div>
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* BLOCO 2 — OUTROS RECURSOS */}
            <section aria-labelledby="section-resources">
              <div className="flex items-center gap-3 mb-5">
                <span className="h-5 w-1 rounded-full bg-[#eb5b29]" />
                <h2
                  id="section-resources"
                  className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] text-white"
                >
                  Outros Recursos
                </h2>
              </div>

              {otherResources.length === 0 ? (
                <div className="rounded-3xl bg-white/95 border border-[#d0d9e6] p-6 text-center text-xs text-[#5a6577]">
                  Nenhum link público cadastrado ainda.
                </div>
              ) : (
                <div className="rounded-3xl bg-white border border-[#d0d9e6] divide-y divide-[#e5e9f0] overflow-hidden">
                  {otherResources.map((item) => {
                    const isCopied = copiedId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 hover:bg-[#f6f7f9]/80 transition-colors ${
                          !item.is_active ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${item.accent_color}14`,
                              color: item.accent_color,
                            }}
                          >
                            <ResourceIcon name={item.icon} className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-[#012d63] truncate">
                                {item.name}
                              </h3>
                              {!item.is_active && (
                                <span className="rounded-full bg-[#f6f7f9] border border-[#d0d9e6] px-2 py-0.5 text-[10px] font-bold uppercase text-[#5a6577]">
                                  Inativo
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#5a6577] truncate mt-0.5">
                              {item.description || item.url}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 sm:pl-4">
                          {item.show_copy_button && (
                            <button
                              type="button"
                              onClick={() => handleCopyLink(item)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                isCopied
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : 'border-[#d0d9e6] bg-white text-[#0f1f38] hover:border-[#012d63]/45 hover:bg-[#f6f7f9]'
                              }`}
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-[#5a6577]" />
                                  Copiar Link
                                </>
                              )}
                            </button>
                          )}

                          <a
                            href={item.url}
                            target={item.open_in_new_tab ? '_blank' : '_self'}
                            rel={item.open_in_new_tab ? 'noopener noreferrer' : undefined}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#012d63] hover:bg-[#001f47] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                          >
                            Abrir
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>

                          {isDeveloper && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingResource(item);
                                setResourceModalOpen(true);
                              }}
                              title="Editar recurso"
                              className="p-2 rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] text-[#5a6577] hover:text-[#012d63] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Manda uma ideia para Mário — centralizado acima do rodapé */}
        <div className="mt-14 mb-4 flex justify-center">
          <button
            type="button"
            onClick={() => setIdeaOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-white border border-[#d0d9e6] px-5 py-2.5 text-xs font-semibold text-[#5a6577] hover:text-[#eb5b29] transition-colors cursor-pointer"
          >
            <Lightbulb className="h-4 w-4 text-[#eb5b29]" />
            <span className="underline underline-offset-4">Manda uma ideia para Mário</span>
          </button>
        </div>
      </main>

      {/* Rodapé Institucional (Fiel ao print) */}
      <footer className="relative z-20 bg-[#001f47] border-t border-white/10 text-white/75">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-white/65 text-center sm:text-left">
            © 2026 HP Academy. Todos os direitos reservados.
          </p>

          <div className="flex items-center gap-5">
            <a
              href="https://hpacademy.com.br/politica-de-privacidade"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-white/70 hover:text-white transition-colors"
            >
              Política de Privacidade
            </a>

            <a
              href="https://evaflow.com.br"
              target="_blank"
              rel="noopener noreferrer"
              title="Desenvolvido por EvaFlow"
              className="inline-flex items-center opacity-80 hover:opacity-100 transition-opacity"
            >
              <img
                src="/assets/EvaFlow-logotipo.svg"
                alt="EvaFlow"
                className="h-3.5 w-auto brightness-0 invert"
              />
            </a>

            <button
              type="button"
              onClick={handleScrollTop}
              aria-label="Voltar ao topo"
              className="h-8 w-8 rounded-full border border-white/20 hover:border-white/50 hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </footer>

      {/* Modais */}
      <IdeaModal open={ideaOpen} onClose={() => setIdeaOpen(false)} />

      {passwordModalOpen && (
        <PasswordChangeModal onClose={() => setPasswordModalOpen(false)} />
      )}

      {isDeveloper && (
        <ResourceModal
          open={resourceModalOpen}
          editing={editingResource}
          onClose={() => setResourceModalOpen(false)}
          onSaved={fetchResources}
        />
      )}
    </div>
  );
}
