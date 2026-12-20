export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function stripBrazilDdi(value: string): string {
  const digits = onlyDigits(value);
  if (digits.length >= 12 && digits.startsWith('55')) {
    return digits.slice(2, 13);
  }
  return digits.slice(0, 11);
}

export function formatPhoneMask(value: string): string {
  const digits = stripBrazilDdi(value);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function normalizePhoneToDb(value: string): string {
  const digits = onlyDigits(value);
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return digits;
  }
  return digits;
}

export function isValidBrPhone(value: string): boolean {
  const dbPhone = normalizePhoneToDb(value);
  return dbPhone.startsWith('55') && (dbPhone.length === 12 || dbPhone.length === 13);
}

/**
 * Mesmo domínio virtual do HP CRM e HP ADM para login compartilhado via WhatsApp.
 */
export function phoneToVirtualEmail(value: string): string {
  return `${normalizePhoneToDb(value)}@hpacademy.crm`;
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function slugify(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/**
 * Proteção contra Open Redirect no fluxo SSO (?redirect=<url>).
 * Aceita somente subdomínios oficiais *.hpacademy.com.br (HTTPS) e localhost em dev.
 */
export function getSafeRedirectUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (
      parsed.protocol === 'https:' &&
      (host === 'hpacademy.com.br' || host.endsWith('.hpacademy.com.br'))
    ) {
      return parsed.toString();
    }

    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (host === 'localhost' || host === '127.0.0.1') &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }

    return null;
  } catch {
    return null;
  }
}
