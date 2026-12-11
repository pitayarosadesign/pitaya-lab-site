-- ============================================
-- PITAYA LAB - Carritos abandonados
-- ============================================
-- Captura los checkouts que no se completaron para recuperarlos
-- desde el panel administrativo con un enlace precargado.

CREATE TABLE IF NOT EXISTS public.abandoned_carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_session_id TEXT UNIQUE,
  recover_token TEXT UNIQUE NOT NULL,
  customer_email TEXT,
  customer_name TEXT,
  customer_phone TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping_method TEXT,
  -- open | recovered | contacted | converted | expired
  status TEXT NOT NULL DEFAULT 'open',
  recovered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_abandoned_carts_status ON public.abandoned_carts (status);
CREATE INDEX IF NOT EXISTS idx_abandoned_carts_created_at ON public.abandoned_carts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_abandoned_carts_email ON public.abandoned_carts (customer_email);
