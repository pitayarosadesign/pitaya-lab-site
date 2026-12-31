-- ============================================
-- PITAYA LAB - Lealtad: puntos, recompensas y canje
-- ============================================
-- Sistema de puntos para fidelizar clientes recurrentes:
--   1. Cada pedido pagado otorga puntos (webhook de Stripe, idempotente).
--   2. Los puntos se canjean por cupones exclusivos desde `loyalty_rewards`.
--   3. Da al cliente una razón para volver a comprar con SU correo, en lugar
--      de registrarse con uno nuevo para reclamar el cupón de bienvenida.
-- Idempotente: seguro de re-ejecutar.
-- ============================================

-- Saldo vigente de puntos (el ledger está en loyalty_transactions).
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0;

-- Libro de movimientos de puntos. `points` es positivo al ganar y negativo al
-- canjear. El índice único (order_id, type='earned') evita que los reintentos
-- del webhook de Stripe acrediten dos veces el mismo pedido.
CREATE TABLE IF NOT EXISTS public.loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('earned', 'redeemed', 'adjusted')),
  points INTEGER NOT NULL,
  description TEXT,
  reward_id UUID,
  coupon_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_loyalty_tx_order_earned
  ON public.loyalty_transactions(order_id)
  WHERE type = 'earned' AND order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_loyalty_tx_email
  ON public.loyalty_transactions(customer_email, created_at DESC);

-- Catálogo de recompensas canjeables por puntos. Al canjear se genera un
-- cupón real en `coupons` (un solo uso) con los datos de la recompensa.
CREATE TABLE IF NOT EXISTS public.loyalty_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  points_cost INTEGER NOT NULL CHECK (points_cost > 0),
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount', 'free_shipping')),
  discount_value DECIMAL(10,2) NOT NULL DEFAULT 0,
  minimum_order_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  validity_days INTEGER NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_loyalty_rewards_updated_at ON public.loyalty_rewards;
CREATE TRIGGER update_loyalty_rewards_updated_at
  BEFORE UPDATE ON public.loyalty_rewards
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Solo el service_role (store y admin usan la service key) puede tocar el
-- saldo de puntos y el catálogo de recompensas.
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin puede todo en loyalty_transactions" ON public.loyalty_transactions;
CREATE POLICY "Admin puede todo en loyalty_transactions"
  ON public.loyalty_transactions FOR ALL
  USING (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Admin puede todo en loyalty_rewards" ON public.loyalty_rewards;
CREATE POLICY "Admin puede todo en loyalty_rewards"
  ON public.loyalty_rewards FOR ALL
  USING (auth.role() = 'service_role');

-- Ajusta el saldo de forma atómica y NUNCA deja saldo negativo. Devuelve el
-- saldo nuevo, o NULL si el movimiento no se pudo aplicar (saldo insuficiente
-- o cliente inexistente). Así el canje no depende de leer-y-luego-escribir.
CREATE OR REPLACE FUNCTION public.adjust_loyalty_points(p_customer_id UUID, p_delta INTEGER)
RETURNS INTEGER AS $$
DECLARE
  v_new INTEGER;
BEGIN
  UPDATE public.customers
  SET loyalty_points = COALESCE(loyalty_points, 0) + p_delta,
      updated_at = NOW()
  WHERE id = p_customer_id
    AND COALESCE(loyalty_points, 0) + p_delta >= 0
  RETURNING loyalty_points INTO v_new;

  RETURN v_new;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.adjust_loyalty_points(UUID, INTEGER) TO service_role;

-- ¿El cliente ya compró antes? Señales de identidad: correo y teléfono
-- normalizado a sus últimos 10 dígitos. Se usa para que `new_customer_only`
-- no se burle creando un correo nuevo con el mismo teléfono.
CREATE OR REPLACE FUNCTION public.has_prior_purchase(p_email TEXT, p_phone TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_email TEXT := lower(trim(coalesce(p_email, '')));
  v_phone TEXT := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_found BOOLEAN := false;
BEGIN
  IF v_email <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.customers
      WHERE lower(trim(email)) = v_email
        AND COALESCE(total_orders, 0) > 0
    ) INTO v_found;
  END IF;

  IF NOT v_found AND v_phone <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.customers
      WHERE COALESCE(total_orders, 0) > 0
        AND phone IS NOT NULL
        AND length(regexp_replace(phone, '\D', '', 'g')) >= 10
        AND right(regexp_replace(phone, '\D', '', 'g'), 10) = v_phone
    ) INTO v_found;
  END IF;

  IF NOT v_found AND v_email <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.orders
      WHERE lower(trim(COALESCE(customer_email, ''))) = v_email
        AND payment_status::TEXT IN ('paid', 'partially_refunded')
    ) INTO v_found;
  END IF;

  IF NOT v_found AND v_phone <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.orders
      WHERE payment_status::TEXT IN ('paid', 'partially_refunded')
        AND customer_phone IS NOT NULL
        AND length(regexp_replace(customer_phone, '\D', '', 'g')) >= 10
        AND right(regexp_replace(customer_phone, '\D', '', 'g'), 10) = v_phone
    ) INTO v_found;
  END IF;

  RETURN v_found;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.has_prior_purchase(TEXT, TEXT) TO service_role;

-- Recompensas iniciales (idempotente por nombre).
INSERT INTO public.loyalty_rewards (name, description, points_cost, discount_type, discount_value, minimum_order_amount, validity_days, is_active)
SELECT 'Envío gratis', 'Envío sin costo en tu siguiente pedido', 80, 'free_shipping', 0, 0, 45, true
WHERE NOT EXISTS (SELECT 1 FROM public.loyalty_rewards WHERE name = 'Envío gratis');

INSERT INTO public.loyalty_rewards (name, description, points_cost, discount_type, discount_value, minimum_order_amount, validity_days, is_active)
SELECT '$100 de descuento', 'Descuento directo en tu siguiente compra', 150, 'fixed_amount', 100, 600, 60, true
WHERE NOT EXISTS (SELECT 1 FROM public.loyalty_rewards WHERE name = '$100 de descuento');

INSERT INTO public.loyalty_rewards (name, description, points_cost, discount_type, discount_value, minimum_order_amount, validity_days, is_active)
SELECT '15% de descuento', 'Nuestro mejor descuento para clientes recurrentes', 250, 'percentage', 15, 800, 60, true
WHERE NOT EXISTS (SELECT 1 FROM public.loyalty_rewards WHERE name = '15% de descuento');

-- Configuración de lealtad en site_config (editable desde admin › Lealtad).
-- mxn_per_point = 10 significa 1 punto por cada $10 MXN pagados.
INSERT INTO public.site_config (key, value)
VALUES ('loyalty_config', '{"enabled": true, "mxn_per_point": 10, "min_redeem_points": 0}'::jsonb)
ON CONFLICT (key) DO NOTHING;
