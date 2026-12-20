import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lightbulb, Loader2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function IdeaModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { session, profile } = useAuth();
  const [ideaText, setIdeaText] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const displayName = profile?.full_name || profile?.nickname || 'Equipe HP';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ideaText.trim()) return;

    setSending(true);
    setStatus(null);

    try {
      const resp = await fetch('/api/feedback/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token || ''}`,
        },
        body: JSON.stringify({
          message: ideaText.trim(),
          authorName: displayName,
        }),
      });

      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        if (data?.fallbackPhone) {
          const encoded = encodeURIComponent(
            `💡 Ideia para o HP Hub — HP Academy (${displayName}):\n\n${ideaText.trim()}`
          );
          window.open(
            `https://wa.me/${String(data.fallbackPhone).replace(/\D/g, '')}?text=${encoded}`,
            '_blank',
            'noopener,noreferrer'
          );
          setStatus({ type: 'ok', text: 'Abrimos o WhatsApp com sua ideia pronta para envio!' });
        } else {
          throw new Error(data?.error || 'Não foi possível enviar a ideia.');
        }
      } else {
        setStatus({ type: 'ok', text: 'Ideia enviada para o WhatsApp do Mário!' });
      }

      setIdeaText('');
      setTimeout(() => {
        setStatus(null);
        onClose();
      }, 1600);
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível enviar a ideia.',
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#012d63]/55 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 border border-[#d0d9e6]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-[#eb5b29]/12 text-[#eb5b29] flex items-center justify-center">
              <Lightbulb className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#012d63]">Manda uma ideia para Mário</h3>
              <p className="text-xs text-[#5a6577]">Sugestão direta no WhatsApp</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#8a94a6] hover:bg-[#f6f7f9] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <textarea
            rows={4}
            required
            value={ideaText}
            onChange={(e) => setIdeaText(e.target.value)}
            placeholder="Conte sua ideia de melhoria, automação ou novo recurso para o ecossistema HP Academy..."
            className="w-full rounded-xl border border-[#d0d9e6] bg-[#f6f7f9] p-3 text-sm text-[#0f1f38] placeholder:text-[#8a94a6] focus:border-[#012d63] focus:bg-white focus:outline-none"
          />

          {status && (
            <div
              className={`rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                status.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {status.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{status.text}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5a6577] hover:bg-[#f6f7f9] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={sending || !ideaText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#eb5b29] hover:bg-[#d44d1f] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Enviar ideia
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
