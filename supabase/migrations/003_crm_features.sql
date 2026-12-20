-- ============================================================================
-- HP Academy Hub — Migration 003: Módulos Internos do HP CRM (Idempotente)
-- ============================================================================

INSERT INTO hub.resource_features (
  resource_id,
  feature_key,
  label,
  description,
  default_on,
  display_order,
  is_active
)
SELECT
  r.id,
  f.feature_key,
  f.label,
  f.description,
  f.default_on,
  f.display_order,
  true
FROM hub.resources r
CROSS JOIN (
  VALUES
    ('sales', 'Funil & Conversas', 'Kanban comercial, chat WhatsApp e criação de novos leads', true, 10),
    ('materials', 'Materiais', 'Biblioteca de arquivos, PDFs e mídias de apoio', true, 20),
    ('bulk_send', 'Disparo em Massa', 'Envio em lote de mensagens para múltiplos leads', false, 30),
    ('settings', 'Configurações', 'Conexão WhatsApp, etapas do funil e ajustes do CRM', false, 40)
) AS f(feature_key, label, description, default_on, display_order)
WHERE r.slug = 'crm'
ON CONFLICT (resource_id, feature_key) DO NOTHING;
