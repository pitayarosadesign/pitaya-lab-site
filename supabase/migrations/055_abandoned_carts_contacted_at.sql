-- ============================================
-- PITAYA LAB - Carritos abandonados: contacted_at
-- ============================================
-- El panel admin marca el carrito como "contacted" al enviar el correo de
-- recuperación (o con el botón "Marcar contactado"). La migración 051 definió
-- `recovered_at` pero no `contacted_at`, y los endpoints `carts/send` y
-- `carts/[id]` sí escriben esa columna, lo que provoca el error:
--   "Could not find the 'contacted_at' column of 'abandoned_carts'".
-- ============================================

ALTER TABLE public.abandoned_carts
  ADD COLUMN IF NOT EXISTS contacted_at TIMESTAMPTZ;
