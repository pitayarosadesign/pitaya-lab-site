-- Historial de campañas de newsletter + destinatarios por campaña.
-- Fase 1: envío manual con filtro "no enviados".
-- Fase 2 (futuro): programación por rango de fechas e intervalo de reenvío
-- usando las columnas start_date / end_date / resend_interval_hours / status.

CREATE TABLE IF NOT EXISTS newsletter_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL,
  intro TEXT,
  hero_image TEXT,
  product_ids UUID[] DEFAULT '{}',
  -- 'sent' = manual enviada; 'active' = programada en curso; 'finished' = rango terminado
  status TEXT NOT NULL DEFAULT 'sent',
  start_date DATE,
  end_date DATE,
  resend_interval_hours INTEGER DEFAULT 48,
  recipient_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS newsletter_recipients (
  campaign_id UUID NOT NULL REFERENCES newsletter_campaigns(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (campaign_id, customer_id)
);

CREATE INDEX IF NOT EXISTS idx_newsletter_recipients_campaign
  ON newsletter_recipients(campaign_id);
