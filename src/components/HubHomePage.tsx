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
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { hubDb } from '../services/supabaseClient';
import type { HubResource } from '../types/database.types';
import { getInitials } from '../utils/format';
import { HeroBackdrop } from './HeroBackdrop';
import { IdeaModal } from './IdeaModal';
import { MyProfileModal } from './MyProfileModal';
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
  const [profileModal, setProfileModal] = useState<{ open: boolean; tab: 'profile' | 'password' }>({
    open: false,
    tab: 'profile',
  });
  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<HubResource | null>(null);

  // Header Smart Sticky + Peek Handle (idêntico ao site hpacademy.com.br)
  const [headerSolid, setHeaderSolid] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollRef = useRef(0);
  const isHoveringHeaderRef = useRef(false);
  const isHoveringTopRef = useRef(false);
  const menuOpenRef = useRef(false);
  const autoHideTimerRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    menuOpenRef.current = menuOpen;
    if (menuOpen && autoHideTimerRef.current) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, [menuOpen]);

  const clearAutoHideTimer = useCallback(() => {
    if (autoHideTimerRef.current) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  const startAutoHideTimer = useCallback(() => {
    clearAutoHideTimer();
    if (isHoveringHeaderRef.current || menuOpenRef.current) return;
    autoHideTimerRef.current = window.setTimeout(() => {
      const currentScroll = window.scrollY;
      if (
        isHoveringHeaderRef.current ||
        isHoveringTopRef.current ||
        menuOpenRef.current ||
        currentScroll < 60
      ) {
        return;
      }
      setHeaderHidden(true);
    }, 3000);
  }, [clearAutoHideTimer]);

  useEffect(() => {
    function handleScroll() {
      const currentScroll = window.scrollY;
      clearAutoHideTimer();

      setHeaderSolid(currentScroll > 40);

      if (currentScroll >= 60) {
        if (currentScroll > lastScrollRef.current && !isHoveringTopRef.current && !menuOpenRef.current) {
          setHeaderHidden(true);
        } else {
          setHeaderHidden(false);
          startAutoHideTimer();
        }
      } else {
        setHeaderHidden(false);
      }

      lastScrollRef.current = currentScroll <= 0 ? 0 : currentScroll;
    }

    function handleMouseMove(e: MouseEvent) {
      const currentScroll = window.scrollY;
      if (currentScroll >= 60) {
        if (e.clientY <= 22) {
          isHoveringTopRef.current = true;
          clearAutoHideTimer();
          setHeaderHidden(false);
        } else if (e.clientY > 88 && isHoveringTopRef.current) {
          isHoveringTopRef.current = false;
          if (!isHoveringHeaderRef.current && !menuOpenRef.current) {
            startAutoHideTimer();
          }
        }
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      clearAutoHideTimer();
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('mousemove', handleMouseMove);
    };
  }, [clearAutoHideTimer, startAutoHideTimer]);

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

      {/* Peek Handle (barrinha superior central quando o header retrai) */}
      <button
        type="button"
        aria-label="Mostrar barra superior"
        onClick={() => {
          setHeaderHidden(false);
          startAutoHideTimer();
        }}
        className={`fixed top-0 left-1/2 -translate-x-1/2 z-40 w-24 h-2 rounded-b-xl bg-white/80 hover:bg-white border-x border-b border-[#012d63]/15 transition-all duration-300 cursor-pointer ${
          headerHidden ? 'opacity-100 visible' : 'opacity-0 invisible pointer-events-none'
        }`}
      />

      {/* Header Smart Sticky (flutuante no topo -> sólido branco ao rolar -> retrai após 3s) */}
      <header
        onMouseEnter={() => {
          isHoveringHeaderRef.current = true;
          clearAutoHideTimer();
        }}
        onMouseLeave={() => {
          isHoveringHeaderRef.current = false;
          if (window.scrollY >= 60 && !headerHidden && !menuOpenRef.current) {
            startAutoHideTimer();
          }
        }}
        className={`fixed top-0 left-0 right-0 z-30 transition-all duration-300 ${
          headerHidden ? '-translate-y-full' : 'translate-y-0'
        } ${
          headerSolid
            ? 'bg-white/95 backdrop-blur-md border-b border-[#d0d9e6]'
            : 'bg-[#012d63]/25 backdrop-blur-sm border-b border-white/15'
        }`}
      >
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logotipo HP Academy */}
          <div className="flex items-center gap-3">
            <img
              src={
                headerSolid
                  ? '/assets/HPAcademy_horizontal.svg'
                  : '/assets/HPAcademy_horizontal-negativa.svg'
              }
              alt="HP Academy"
              className="h-7 sm:h-8 w-auto transition-all"
            />
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase transition-colors ${
                headerSolid
                  ? 'bg-[#012d63]/6 border-[#012d63]/15 text-[#012d63]'
                  : 'bg-white/12 border-white/20 text-white'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#eb5b29]" />
              HUB
            </span>
          </div>

          {/* Ações à direita */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {isDeveloper && (
              <>
                <button
                  type="button"
                  onClick={onOpenPeople}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    headerSolid
                      ? 'bg-[#f6f7f9] hover:bg-[#e8edf5] border-[#d0d9e6] text-[#012d63]'
                      : 'bg-white/12 hover:bg-white/20 border-white/20 text-white'
                  }`}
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#eb5b29] hover:bg-[#d44d1f] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Novo Recurso</span>
                </button>
              </>
            )}

            {/* Pílula do Usuário Logado */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-full border pl-1.5 pr-3 py-1 transition-colors cursor-pointer ${
                  headerSolid
                    ? 'bg-[#f6f7f9] hover:bg-[#e8edf5] border-[#d0d9e6] text-[#012d63]'
                    : 'bg-white/12 hover:bg-white/20 border-white/25 text-white'
                }`}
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
                <ChevronDown
                  className={`h-3.5 w-3.5 ${headerSolid ? 'text-[#5a6577]' : 'text-white/75'}`}
                />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#d0d9e6] p-2 text-[#0f1f38] z-50">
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
                      setProfileModal({ open: true, tab: 'profile' });
                    }}
                    className="w-full mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#0f1f38] hover:bg-[#f6f7f9] transition-colors cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5 text-[#012d63]" />
                    Meu Perfil
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setProfileModal({ open: true, tab: 'password' });
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#0f1f38] hover:bg-[#f6f7f9] transition-colors cursor-pointer"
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

      {/* Conteúdo Principal Compacto (todos os botões visíveis na primeira dobra) */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-5 sm:px-8 pt-22 sm:pt-24 pb-6 flex flex-col justify-between">
        <div>
          {/* Saudação enxuta */}
          <div className="mb-5">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Olá,{' '}
              <span className="underline decoration-[#eb5b29] decoration-3 underline-offset-4">
                {profile?.nickname || 'equipe'}
              </span>
              .
            </h1>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="inline-flex items-center gap-2.5 rounded-full bg-white/12 border border-white/20 px-5 py-2.5 text-sm font-medium text-white backdrop-blur-md">
                <Loader2 className="h-4 w-4 animate-spin text-[#eb5b29]" />
                Carregando recursos...
              </div>
            </div>
          ) : loadError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              {loadError}
            </div>
          ) : (
            <div className="space-y-5">
              {/* BLOCO 1 — Cards de Aplicativos (sem título) */}
              <section aria-label="Aplicativos">
                {apps.length === 0 ? (
                  <div className="rounded-2xl bg-white/95 border border-[#d0d9e6] p-6 text-center">
                    <p className="text-sm font-semibold text-[#012d63]">
                      Nenhum aplicativo liberado para a sua conta ainda.
                    </p>
                    <p className="text-xs text-[#5a6577] mt-1">
                      Fale com o Mário caso precise de acesso ao CRM, ADM ou Portal do Aluno.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {apps.map((app) => (
                      <div
                        key={app.id}
                        className={`group relative rounded-2xl bg-white border border-[#d0d9e6] hover:border-[#eb5b29] transition-all flex flex-col justify-between p-5 min-h-[126px] ${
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
                            className="absolute top-3.5 right-3.5 z-10 p-1.5 rounded-lg bg-[#f6f7f9] text-[#5a6577] hover:text-[#012d63] hover:bg-[#e8edf5] transition-colors cursor-pointer"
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
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                              style={{
                                backgroundColor: `${app.accent_color}14`,
                                color: app.accent_color,
                              }}
                            >
                              <ResourceIcon name={app.icon} className="h-5 w-5" />
                            </div>
                            {!app.is_active && (
                              <span className="rounded-full bg-[#f6f7f9] border border-[#d0d9e6] px-2 py-0.5 text-[10px] font-bold uppercase text-[#5a6577] mr-8">
                                Inativo
                              </span>
                            )}
                          </div>

                          <div className="mt-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <h2 className="text-lg sm:text-xl font-extrabold text-[#012d63] tracking-tight group-hover:text-[#eb5b29] transition-colors">
                                {app.name}
                              </h2>
                              <span className="h-7 w-7 rounded-full bg-[#f6f7f9] group-hover:bg-[#012d63] text-[#012d63] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                            {app.description && (
                              <p className="text-xs text-[#5a6577] mt-1 leading-snug line-clamp-1">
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

              {/* BLOCO 2 — Lista de Links Públicos & LPs (sem título) */}
              {otherResources.length > 0 && (
                <section aria-label="Links rápidos">
                  <div className="rounded-2xl bg-white border border-[#d0d9e6] divide-y divide-[#e5e9f0] overflow-hidden">
                    {otherResources.map((item) => {
                      const isCopied = copiedId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-5 py-3 hover:bg-[#f6f7f9]/80 transition-colors ${
                            !item.is_active ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: `${item.accent_color}14`,
                                color: item.accent_color,
                              }}
                            >
                              <ResourceIcon name={item.icon} className="h-4 w-4" />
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
                              <p className="text-xs text-[#5a6577] truncate">
                                {item.description || item.url}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 sm:pl-4">
                            {item.show_copy_button && (
                              <button
                                type="button"
                                onClick={() => handleCopyLink(item)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#012d63] hover:bg-[#001f47] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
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
                                className="p-1.5 rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] text-[#5a6577] hover:text-[#012d63] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Manda uma ideia para Mário — centralizado acima do rodapé */}
        <div className="mt-7 mb-1 flex justify-center">
          <button
            type="button"
            onClick={() => setIdeaOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-white border border-[#d0d9e6] px-4 py-2 text-xs font-semibold text-[#5a6577] hover:text-[#eb5b29] transition-colors cursor-pointer"
          >
            <Lightbulb className="h-3.5 w-3.5 text-[#eb5b29]" />
            <span className="underline underline-offset-4">Manda uma ideia para Mário</span>
          </button>
        </div>
      </main>

      {/* Rodapé Institucional */}
      <footer className="relative z-20 bg-[#001f47] border-t border-white/10 text-white/75">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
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
              className="h-7 w-7 rounded-full border border-white/20 hover:border-white/50 hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </footer>

      {/* Modais */}
      <IdeaModal open={ideaOpen} onClose={() => setIdeaOpen(false)} />

      {profileModal.open && (
        <MyProfileModal
          open={profileModal.open}
          initialTab={profileModal.tab}
          onClose={() => setProfileModal((prev) => ({ ...prev, open: false }))}
        />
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
