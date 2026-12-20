import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { hubDb } from '../services/supabaseClient';
import type { HubResource, ResourceCategory } from '../types/database.types';
import { slugify } from '../utils/format';
import { ACCENT_COLOR_PRESETS, RESOURCE_ICON_OPTIONS, ResourceIcon } from './ResourceIcon';

interface ResourceModalProps {
  open: boolean;
  editing: HubResource | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function ResourceModal({ open, editing, onClose, onSaved }: ResourceModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('app');
  const [icon, setIcon] = useState('LayoutGrid');
  const [accentColor, setAccentColor] = useState('#012d63');
  const [showCopyButton, setShowCopyButton] = useState(false);
  const [requiresPermission, setRequiresPermission] = useState(true);
  const [openInNewTab, setOpenInNewTab] = useState(true);
  const [displayOrder, setDisplayOrder] = useState(10);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setName(editing.name);
      setSlug(editing.slug);
      setSlugTouched(true);
      setDescription(editing.description || '');
      setUrl(editing.url);
      setCategory(editing.category);
      setIcon(editing.icon || 'Globe');
      setAccentColor(editing.accent_color || '#012d63');
      setShowCopyButton(editing.show_copy_button);
      setRequiresPermission(editing.requires_permission);
      setOpenInNewTab(editing.open_in_new_tab);
      setDisplayOrder(editing.display_order);
      setIsActive(editing.is_active);
    } else {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setDescription('');
      setUrl('https://');
      setCategory('app');
      setIcon('LayoutGrid');
      setAccentColor('#012d63');
      setShowCopyButton(false);
      setRequiresPermission(true);
      setOpenInNewTab(true);
      setDisplayOrder(40);
      setIsActive(true);
    }
  }, [open, editing]);

  if (!open) return null;

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  function handleCategoryChange(nextCat: ResourceCategory) {
    setCategory(nextCat);
    if (!editing) {
      if (nextCat === 'resource') {
        setShowCopyButton(true);
        setRequiresPermission(false);
        setIcon('Globe');
      } else {
        setShowCopyButton(false);
        setRequiresPermission(true);
        setIcon('LayoutGrid');
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanSlug = slugify(slug || name);
    if (!name.trim() || !cleanSlug) {
      setError('Informe o nome e um identificador (slug) válido.');
      return;
    }

    try {
      new URL(url.trim());
    } catch {
      setError('Informe uma URL válida começando com https://');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: cleanSlug,
        description: description.trim() || null,
        url: url.trim(),
        category,
        icon,
        accent_color: accentColor,
        show_copy_button: showCopyButton,
        requires_permission: requiresPermission,
        open_in_new_tab: openInNewTab,
        display_order: Number(displayOrder) || 0,
        is_active: isActive,
      };

      const { error: dbErr } = editing
        ? await hubDb().from('resources').update(payload).eq('id', editing.id)
        : await hubDb().from('resources').insert(payload);

      if (dbErr) {
        if (dbErr.message.toLowerCase().includes('duplicate')) {
          throw new Error('Já existe um recurso com este slug. Escolha outro identificador.');
        }
        throw new Error(dbErr.message);
      }

      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar recurso.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    if (!window.confirm(`Remover "${editing.name}" do HP Hub?`)) return;

    setDeleting(true);
    setError(null);
    try {
      const { error: dbErr } = await hubDb().from('resources').delete().eq('id', editing.id);
      if (dbErr) throw new Error(dbErr.message);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover recurso.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#012d63]/65 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl bg-white p-6 sm:p-7 border border-[#d0d9e6] my-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#eb5b29]">
              Catálogo do Hub
            </span>
            <h2 className="text-lg font-bold text-[#012d63]">
              {editing ? `Editar ${editing.name}` : 'Novo Recurso'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8a94a6] hover:bg-[#f6f7f9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ResourceCategory)}
                className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
              >
                <option value="app">Aplicativo (Card principal)</option>
                <option value="resource">Outro Recurso / LP</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                Ordem de exibição
              </label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                Nome *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: CRM, ADM, LP ENEM..."
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
                Identificador (slug) *
              </label>
              <input
                type="text"
                required
                placeholder="ex: adm, crm, lp-enem"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-mono text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
              URL de destino *
            </label>
            <input
              type="url"
              required
              placeholder="https://adm.hpacademy.com.br"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1">
              Descrição curta
            </label>
            <input
              type="text"
              placeholder="Breve explicação do que faz esta ferramenta ou link"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] px-3.5 py-2.5 text-sm font-medium text-[#0f1f38] focus:border-[#012d63] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Seletor de Cor e Ícone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1.5">
                Cor de destaque
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    title={preset.label}
                    onClick={() => setAccentColor(preset.value)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                      accentColor === preset.value
                        ? 'scale-110 border-[#0f1f38]'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.value }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a6577] mb-1.5">
                Ícone
              </label>
              <div className="grid grid-cols-8 gap-1.5">
                {RESOURCE_ICON_OPTIONS.map((iconName) => (
                  <button
                    key={iconName}
                    type="button"
                    title={iconName}
                    onClick={() => setIcon(iconName)}
                    className={`h-8 w-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                      icon === iconName
                        ? 'border-[#012d63] bg-[#012d63]/10 text-[#012d63]'
                        : 'border-[#d0d9e6] bg-[#f6f7f9] text-[#5a6577] hover:border-[#012d63]/45'
                    }`}
                  >
                    <ResourceIcon name={iconName} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Flags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#e5e9f0]">
            <label className="flex items-center gap-2.5 text-xs font-medium text-[#0f1f38] cursor-pointer">
              <input
                type="checkbox"
                checked={requiresPermission}
                onChange={(e) => setRequiresPermission(e.target.checked)}
                className="h-4 w-4 rounded accent-[#012d63]"
              />
              Exigir liberação por checkbox (RBAC)
            </label>

            <label className="flex items-center gap-2.5 text-xs font-medium text-[#0f1f38] cursor-pointer">
              <input
                type="checkbox"
                checked={showCopyButton}
                onChange={(e) => setShowCopyButton(e.target.checked)}
                className="h-4 w-4 rounded accent-[#012d63]"
              />
              Exibir botão "Copiar Link"
            </label>

            <label className="flex items-center gap-2.5 text-xs font-medium text-[#0f1f38] cursor-pointer">
              <input
                type="checkbox"
                checked={openInNewTab}
                onChange={(e) => setOpenInNewTab(e.target.checked)}
                className="h-4 w-4 rounded accent-[#012d63]"
              />
              Abrir em nova aba
            </label>

            <label className="flex items-center gap-2.5 text-xs font-medium text-[#0f1f38] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-[#012d63]"
              />
              Recurso ativo no Hub
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#e5e9f0]">
            <div>
              {editing && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Excluir
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5a6577] hover:bg-[#f6f7f9] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#012d63] hover:bg-[#001f47] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editing ? 'Salvar alterações' : 'Criar recurso'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
