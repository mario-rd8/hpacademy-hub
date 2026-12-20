# HP Academy Hub (`hp-hub-v1`)

Porta de entrada única do ecossistema **HP Academy** (`https://hub.hpacademy.com.br`), construída seguindo a metodologia **BD-Perfect** (Database-First, zero mocks, RLS desde o dia 0, Dockerfile multi-stage Node 20 Alpine).

## Funcionalidades Principais
- **Login Único (SSO `*.hpacademy.com.br`):** Login via WhatsApp (`@hpacademy.crm`, compatível com HP ADM e HP CRM) usando `@supabase/ssr` com cookies compartilhados no domínio `.hpacademy.com.br` e suporte a `?redirect=<url>` com proteção contra Open Redirect.
- **Primeiro Acesso Seguro:** Pessoas cadastradas recebem senha temporária e criam sua nova senha pessoal automaticamente ao entrar.
- **Gestão de Pessoas (Exclusivo `Desenvolvedor`):** Cadastro com foto, nome completo, apelido, WhatsApp, e-mail e função (`Professor`, `Staff`, `Administrador`, `Sócio`, `Desenvolvedor`), checkboxes de acesso por ferramenta (`UPSERT` atômico) e botão **"Enviar nova senha temporária"** via WhatsApp.
- **Catálogo Dinâmico de Recursos:** Blocos **Aplicativos** e **Outros Recursos** com botão **"Copiar Link"** em 1 clique e modal `+ Novo Recurso` / `Editar Recurso`.
- **Manda uma ideia para Mário:** Modal integrado ao WhatsApp do Mário (mesma arquitetura do `hp-adm-v1`, sem n8n).

## Setup do Banco de Dados (Supabase)
1. Execute `supabase/migrations/001_hub_schema.sql` no SQL Editor do Supabase (`supabase.evaflow.com.br`).
2. Execute `supabase/seed.sql` para cadastrar os aplicativos e links iniciais.
3. Certifique-se de que o schema `hub` esteja incluído nos schemas expostos do PostgREST (`PGRST_DB_SCHEMAS`, junto com `public`, `adm` e `crm`).

## Variáveis de Ambiente (Coolify / Local)
Veja `.env.example`. No Coolify, lembre-se de marcar `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SSO_COOKIE_DOMAIN` e `VITE_HUB_URL` como **Build Variables** (além das variáveis de runtime `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `EVOLUTION_API_URL` e `EVOLUTION_API_KEY`).

## Desenvolvimento Local
```bash
npm install
npm run dev      # Frontend Vite (porta 5175, proxy /api -> :3000)
npm start        # Servidor Node (porta 3000)
```
