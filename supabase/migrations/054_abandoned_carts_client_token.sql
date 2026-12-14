-- ============================================
-- PITAYA LAB - Carritos abandonados: client_token
-- ============================================
-- Agrega un token de sesión de navegador (client_token) para enlazar la
-- captura temprana del correo (/api/checkout/capture, antes de Stripe) con la
-- sesión de Stripe creada en /api/checkout/create. Permite hacer upsert por
-- token en lugar de insertar una fila nueva en cada intento de pago.
--
-- NO es UNIQUE a propósito: un mismo token puede quedar ligado a una fila
-- terminal (converted/superseded) y, a la vez, a una nueva fila abierta cuando
-- el candado server-side decide insertar en lugar de actualizar.

ALTER TABLE public.abandoned_carts
  ADD COLUMN IF NOT EXISTS client_token TEXT;

CREATE INDEX IF NOT EXISTS idx_abandoned_carts_client_token
  ON public.abandoned_carts (client_token);
