import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');

// Carrega .env.local e .env em desenvolvimento local sem sobrescrever variáveis já injetadas
function loadEnvFile(filename) {
  const fullPath = path.join(__dirname, filename);
  if (!fs.existsSync(fullPath)) return;
  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const EVOLUTION_API_URL = (process.env.EVOLUTION_API_URL || '').replace(/\/+$/, '');
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || '';
const EVOLUTION_DEFAULT_INSTANCE = (process.env.EVOLUTION_DEFAULT_INSTANCE || '').trim();
const HUB_PUBLIC_URL = (process.env.VITE_HUB_URL || 'https://hub.hpacademy.com.br').replace(/\/+$/, '');

const VALID_JOB_ROLES = new Set(['Desenvolvedor', 'Sócio', 'Administrador', 'Professor', 'Staff']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizePhoneToDb(value) {
  const digits = onlyDigits(value);
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return digits;
  }
  return digits;
}

function isValidBrPhone(value) {
  const dbPhone = normalizePhoneToDb(value);
  return dbPhone.startsWith('55') && (dbPhone.length === 12 || dbPhone.length === 13);
}

function formatBrPhoneDisplay(dbPhone) {
  const digits = onlyDigits(dbPhone);
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return dbPhone;
}

function phoneToVirtualEmail(phone) {
  return `${normalizePhoneToDb(phone)}@hpacademy.crm`;
}

function generateTempPassword() {
  const num = crypto.randomInt(1000, 9999);
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const a = letters[crypto.randomInt(0, letters.length)];
  const b = letters[crypto.randomInt(0, letters.length)];
  return `HP${a}${b}${num}`;
}

async function supabaseRest(schema, restPath, options = {}) {
  const { method = 'GET', body, prefer } = options;
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Accept-Profile': schema,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Profile'] = schema;
  }
  if (prefer) headers.Prefer = prefer;

  return fetch(`${SUPABASE_URL}/rest/v1/${restPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function supabaseAuthAdmin(adminPath, options = {}) {
  const { method = 'GET', body } = options;
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  return fetch(`${SUPABASE_URL}/auth/v1/admin/${adminPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function verifyUserToken(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;

  try {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

async function getHubProfile(userId) {
  const resp = await supabaseRest(
    'hub',
    `profiles?id=eq.${encodeURIComponent(userId)}&select=id,full_name,nickname,whatsapp,email,avatar_url,job_role,must_change_password,is_active`
  );
  if (!resp.ok) return null;
  const rows = await resp.json();
  return rows?.[0] || null;
}

async function requireAuthenticatedMember(req, res) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    sendJson(res, 500, {
      error: 'Servidor mal configurado: SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausente.',
    });
    return null;
  }

  const user = await verifyUserToken(req);
  if (!user) {
    sendJson(res, 401, { error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return null;
  }

  const profile = await getHubProfile(user.id);
  if (!profile || !profile.is_active) {
    sendJson(res, 403, { error: 'Usuário inativo ou sem perfil ativo no HP Hub.' });
    return null;
  }

  return { user, profile };
}

async function requireDeveloper(req, res) {
  const auth = await requireAuthenticatedMember(req, res);
  if (!auth) return null;

  if (auth.profile.job_role !== 'Desenvolvedor') {
    sendJson(res, 403, { error: 'Acesso restrito ao Desenvolvedor.' });
    return null;
  }

  return auth;
}

async function resolveWhatsAppConfig() {
  let feedbackWhatsapp = '';
  let instanceName = EVOLUTION_DEFAULT_INSTANCE;

  try {
    const [admResp, crmResp] = await Promise.all([
      supabaseRest(
        'adm',
        'settings?id=eq.true&select=feedback_whatsapp,whatsapp_client_mode,whatsapp_client_instance'
      ),
      supabaseRest('crm', 'whatsapp_settings?id=eq.true&select=instance_name'),
    ]);

    const admRow = admResp.ok ? (await admResp.json())?.[0] : null;
    const crmRow = crmResp.ok ? (await crmResp.json())?.[0] : null;

    if (admRow?.feedback_whatsapp) {
      feedbackWhatsapp = normalizePhoneToDb(admRow.feedback_whatsapp);
    }

    if (admRow?.whatsapp_client_mode === 'custom' && admRow?.whatsapp_client_instance) {
      instanceName = String(admRow.whatsapp_client_instance).trim();
    } else if (crmRow?.instance_name) {
      instanceName = String(crmRow.instance_name).trim();
    }
  } catch {
    // Mantém fallback de ambiente
  }

  return { feedbackWhatsapp, instanceName };
}

async function sendEvolutionWhatsApp(targetPhone, text, overrideInstance) {
  const { instanceName } = await resolveWhatsAppConfig();
  const resolvedInstance = overrideInstance || instanceName;

  if (!EVOLUTION_API_URL || !EVOLUTION_API_KEY || !resolvedInstance) {
    return {
      ok: false,
      error: 'Evolution API ou instância WhatsApp não configurada neste servidor.',
    };
  }

  try {
    const evoResp = await fetch(
      `${EVOLUTION_API_URL}/message/sendText/${encodeURIComponent(resolvedInstance)}`,
      {
        method: 'POST',
        headers: {
          apikey: EVOLUTION_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          number: normalizePhoneToDb(targetPhone),
          text,
        }),
      }
    );

    if (!evoResp.ok) {
      const detail = await evoResp.text();
      return { ok: false, error: `Evolution API retornou ${evoResp.status}: ${detail}` };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro de conexão com a Evolution API.',
    };
  }
}

function buildTempPasswordMessage({ nickname, whatsapp, tempPassword, isWelcome }) {
  const displayPhone = formatBrPhoneDisplay(whatsapp);
  if (isWelcome) {
    return [
      `Olá, ${nickname}! 👋`,
      '',
      `Seu acesso ao *HP Academy Hub* já está liberado:`,
      '',
      `🔗 *Link:* ${HUB_PUBLIC_URL}`,
      `📱 *WhatsApp:* ${displayPhone}`,
      `🔑 *Senha temporária:* ${tempPassword}`,
      '',
      `No seu primeiro acesso, o sistema vai pedir para você criar a sua nova senha pessoal.`,
    ].join('\n');
  }

  return [
    `Olá, ${nickname}! 👋`,
    '',
    `Geramos uma nova senha temporária para o seu acesso ao *HP Academy Hub*:`,
    '',
    `🔗 *Link:* ${HUB_PUBLIC_URL}`,
    `📱 *WhatsApp:* ${displayPhone}`,
    `🔑 *Nova senha temporária:* ${tempPassword}`,
    '',
    `Ao entrar, o sistema vai solicitar que você escolha uma nova senha pessoal.`,
  ].join('\n');
}

async function handleApi(req, res, pathname) {
  // 1. Healthcheck
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'hp-hub-v1' });
  }

  // 2. Manda uma ideia para Mário (idêntico ao hp-adm-v1)
  if (pathname === '/api/feedback/send' && req.method === 'POST') {
    const auth = await requireAuthenticatedMember(req, res);
    if (!auth) return;

    const body = await readJsonBody(req);
    const message = String(body.message || '').trim();
    if (!message) {
      return sendJson(res, 400, { error: 'Escreva sua ideia antes de enviar.' });
    }

    const { feedbackWhatsapp, instanceName } = await resolveWhatsAppConfig();
    const targetPhone = normalizePhoneToDb(body.targetPhone || feedbackWhatsapp);
    if (!targetPhone) {
      return sendJson(res, 400, {
        error: 'WhatsApp do Mário não encontrado nas configurações do ADM.',
      });
    }

    const authorName = auth.profile.full_name || auth.profile.nickname || 'Equipe HP';
    const text = `💡 *Ideia para o HP Hub — HP Academy*\n*Enviada por:* ${authorName}\n\n${message}`;
    const result = await sendEvolutionWhatsApp(targetPhone, text, instanceName);

    if (!result.ok) {
      return sendJson(res, 503, {
        error: result.error,
        fallbackPhone: targetPhone,
      });
    }

    return sendJson(res, 200, { ok: true });
  }

  // 3. Criar nova pessoa (Somente Desenvolvedor)
  if (pathname === '/api/admin/users' && req.method === 'POST') {
    const auth = await requireDeveloper(req, res);
    if (!auth) return;

    const body = await readJsonBody(req);
    const fullName = String(body.full_name || '').trim();
    const nickname = String(body.nickname || '').trim() || fullName.split(/\s+/)[0] || '';
    const rawWhatsapp = String(body.whatsapp || '').trim();
    const email = String(body.email || '').trim() || null;
    const avatarUrl = String(body.avatar_url || '').trim() || null;
    const jobRole = String(body.job_role || 'Staff').trim();
    const permissionIds = Array.isArray(body.permission_resource_ids)
      ? body.permission_resource_ids.filter((id) => typeof id === 'string' && id.trim())
      : [];
    const sendWhatsapp = body.send_whatsapp !== false;

    if (!fullName) {
      return sendJson(res, 400, { error: 'Informe o nome completo.' });
    }
    if (!isValidBrPhone(rawWhatsapp)) {
      return sendJson(res, 400, {
        error: 'Informe um WhatsApp válido com DDD (ex: (81) 99999-9999).',
      });
    }
    if (!VALID_JOB_ROLES.has(jobRole)) {
      return sendJson(res, 400, { error: 'Função inválida.' });
    }

    const whatsapp = normalizePhoneToDb(rawWhatsapp);
    const virtualEmail = phoneToVirtualEmail(whatsapp);
    const tempPassword = String(body.temporary_password || '').trim() || generateTempPassword();

    if (tempPassword.length < 6) {
      return sendJson(res, 400, { error: 'A senha temporária deve ter pelo menos 6 caracteres.' });
    }

    // Cria usuário no Supabase Auth
    const createResp = await supabaseAuthAdmin('users', {
      method: 'POST',
      body: {
        email: virtualEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          nickname,
          phone: whatsapp,
        },
      },
    });

    if (!createResp.ok) {
      const errData = await createResp.json().catch(() => ({}));
      const msg = errData?.msg || errData?.message || 'Não foi possível criar o usuário no Auth.';
      const friendly = msg.toLowerCase().includes('already')
        ? 'Já existe uma conta cadastrada com este número de WhatsApp.'
        : msg;
      return sendJson(res, 400, { error: friendly });
    }

    const createdUser = await createResp.json();
    const userId = createdUser.id;

    // Grava perfil em hub.profiles
    const profileResp = await supabaseRest('hub', 'profiles?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: [
        {
          id: userId,
          full_name: fullName,
          nickname,
          whatsapp,
          email,
          avatar_url: avatarUrl,
          job_role: jobRole,
          must_change_password: true,
          is_active: true,
        },
      ],
    });

    if (!profileResp.ok) {
      const detail = await profileResp.text();
      return sendJson(res, 500, {
        error: `Usuário criado no Auth, mas falhou ao gravar perfil no Hub: ${detail}`,
      });
    }

    const savedProfile = (await profileResp.json())?.[0] || null;

    // Sincronização best-effort com crm.profiles para compatibilidade com ADM/CRM
    supabaseRest('crm', 'profiles?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=ignore-duplicates,return=minimal',
      body: [
        {
          id: userId,
          full_name: fullName,
          phone: whatsapp,
          email: email || virtualEmail,
          avatar_url: avatarUrl,
          role: jobRole === 'Desenvolvedor' || jobRole === 'Administrador' || jobRole === 'Sócio' ? 'admin' : 'user',
        },
      ],
    }).catch(() => {});

    // Permissões iniciais (UPSERT atômico)
    if (permissionIds.length > 0) {
      await supabaseRest('hub', 'user_permissions?on_conflict=user_id,resource_id', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: permissionIds.map((resourceId) => ({
          user_id: userId,
          resource_id: resourceId,
          can_access: true,
          granted_by: auth.profile.id,
        })),
      });
    }

    const whatsappMessage = buildTempPasswordMessage({
      nickname,
      whatsapp,
      tempPassword,
      isWelcome: true,
    });

    let whatsappSent = false;
    let whatsappError = null;
    if (sendWhatsapp) {
      const waResult = await sendEvolutionWhatsApp(whatsapp, whatsappMessage);
      whatsappSent = waResult.ok;
      whatsappError = waResult.error || null;
    }

    return sendJson(res, 201, {
      ok: true,
      profile: savedProfile,
      temporary_password: tempPassword,
      whatsapp_sent: whatsappSent,
      whatsapp_error: whatsappError,
      whatsapp_message: whatsappMessage,
      whatsapp_number: whatsapp,
    });
  }

  // 4. Atualizar pessoa existente (Somente Desenvolvedor)
  const patchMatch = pathname.match(/^\/api\/admin\/users\/([0-9a-fA-F-]+)$/);
  if (patchMatch && req.method === 'PATCH') {
    const auth = await requireDeveloper(req, res);
    if (!auth) return;

    const targetId = patchMatch[1];
    const body = await readJsonBody(req);
    const existing = await getHubProfile(targetId);
    if (!existing) {
      return sendJson(res, 404, { error: 'Pessoa não encontrada.' });
    }

    const fullName = String(body.full_name ?? existing.full_name).trim();
    const nickname = String(body.nickname ?? existing.nickname).trim() || fullName.split(/\s+/)[0];
    const rawWhatsapp = String(body.whatsapp ?? existing.whatsapp).trim();
    const email = body.email !== undefined ? String(body.email || '').trim() || null : existing.email;
    const avatarUrl =
      body.avatar_url !== undefined ? String(body.avatar_url || '').trim() || null : existing.avatar_url;
    const jobRole = String(body.job_role ?? existing.job_role).trim();
    const isActive = typeof body.is_active === 'boolean' ? body.is_active : existing.is_active;

    if (!fullName) {
      return sendJson(res, 400, { error: 'Informe o nome completo.' });
    }
    if (!isValidBrPhone(rawWhatsapp)) {
      return sendJson(res, 400, { error: 'WhatsApp inválido.' });
    }
    if (!VALID_JOB_ROLES.has(jobRole)) {
      return sendJson(res, 400, { error: 'Função inválida.' });
    }

    // Protege contra auto-bloqueio acidental do Desenvolvedor
    if (targetId === auth.profile.id && (!isActive || jobRole !== 'Desenvolvedor')) {
      return sendJson(res, 400, {
        error: 'Você não pode remover sua própria função de Desenvolvedor ou desativar sua conta.',
      });
    }

    const whatsapp = normalizePhoneToDb(rawWhatsapp);
    const virtualEmail = phoneToVirtualEmail(whatsapp);

    // Atualiza email virtual e metadata no Supabase Auth
    const authUpdateResp = await supabaseAuthAdmin(`users/${encodeURIComponent(targetId)}`, {
      method: 'PUT',
      body: {
        email: virtualEmail,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          nickname,
          phone: whatsapp,
        },
      },
    });

    if (!authUpdateResp.ok) {
      const errData = await authUpdateResp.json().catch(() => ({}));
      return sendJson(res, 400, {
        error: errData?.msg || errData?.message || 'Não foi possível atualizar a conta no Auth.',
      });
    }

    const updateResp = await supabaseRest(
      'hub',
      `profiles?id=eq.${encodeURIComponent(targetId)}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          full_name: fullName,
          nickname,
          whatsapp,
          email,
          avatar_url: avatarUrl,
          job_role: jobRole,
          is_active: isActive,
        },
      }
    );

    if (!updateResp.ok) {
      const detail = await updateResp.text();
      return sendJson(res, 500, { error: `Falha ao atualizar perfil: ${detail}` });
    }

    const updatedProfile = (await updateResp.json())?.[0] || null;
    return sendJson(res, 200, { ok: true, profile: updatedProfile });
  }

  // 5. Enviar nova senha temporária via WhatsApp (Somente Desenvolvedor)
  const resetMatch = pathname.match(/^\/api\/admin\/users\/([0-9a-fA-F-]+)\/reset-password$/);
  if (resetMatch && req.method === 'POST') {
    const auth = await requireDeveloper(req, res);
    if (!auth) return;

    const targetId = resetMatch[1];
    const body = await readJsonBody(req);
    const target = await getHubProfile(targetId);

    if (!target) {
      return sendJson(res, 404, { error: 'Pessoa não encontrada.' });
    }

    const tempPassword = String(body.temporary_password || '').trim() || generateTempPassword();
    if (tempPassword.length < 6) {
      return sendJson(res, 400, { error: 'A senha temporária deve ter pelo menos 6 caracteres.' });
    }

    const authResp = await supabaseAuthAdmin(`users/${encodeURIComponent(targetId)}`, {
      method: 'PUT',
      body: {
        password: tempPassword,
      },
    });

    if (!authResp.ok) {
      const errData = await authResp.json().catch(() => ({}));
      return sendJson(res, 500, {
        error: errData?.msg || errData?.message || 'Não foi possível redefinir a senha no Auth.',
      });
    }

    await supabaseRest('hub', `profiles?id=eq.${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        must_change_password: true,
      },
    });

    const whatsappMessage = buildTempPasswordMessage({
      nickname: target.nickname || target.full_name.split(/\s+/)[0],
      whatsapp: target.whatsapp,
      tempPassword,
      isWelcome: false,
    });

    const sendWhatsapp = body.send_whatsapp !== false;
    let whatsappSent = false;
    let whatsappError = null;
    if (sendWhatsapp) {
      const waResult = await sendEvolutionWhatsApp(target.whatsapp, whatsappMessage);
      whatsappSent = waResult.ok;
      whatsappError = waResult.error || null;
    }

    return sendJson(res, 200, {
      ok: true,
      temporary_password: tempPassword,
      whatsapp_sent: whatsappSent,
      whatsapp_error: whatsappError,
      whatsapp_message: whatsappMessage,
      whatsapp_number: target.whatsapp,
    });
  }

  return sendJson(res, 404, { error: 'Rota de API não encontrada.' });
}

function serveStatic(req, res, pathname) {
  const safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Build não encontrado. Execute npm run build.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    pathname.startsWith('/assets/') && ext !== '.html'
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsed.pathname;

    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname);
      return;
    }

    serveStatic(req, res, pathname);
  } catch (err) {
    console.error('[HP Hub Server Error]', err);
    if (!res.headersSent) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Erro interno do servidor.',
      });
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[HP Hub] Servidor rodando em http://0.0.0.0:${PORT}`);
});
