-- ============================================
-- PITAYA LAB - Carritos abandonados: automatización
-- ============================================
-- contacted_stage registra qué correo ya se envió para que el cron del store
-- (/api/carts/automation) no duplique envíos:
--   NULL        -> sin contacto (espera el recordatorio de 2h)
--   'reminder'  -> ya recibió recordatorio (espera el empujón final de 24h)
--   'incentive' -> ya recibió empujón final (no volver a contactar)
-- ============================================

ALTER TABLE public.abandoned_carts
  ADD COLUMN IF NOT EXISTS contacted_stage TEXT;
