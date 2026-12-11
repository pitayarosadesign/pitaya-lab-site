-- Cupones: límite opcional de usos por cliente + registro de usos por cupón/cliente.
-- El uso se registra ÚNICAMENTE en el webhook checkout.session.completed
-- (cuando el pago sí se concreta), para no "quemar" el cupón en carritos abandonados.

ALTER TABLE coupons
  ADD COLUMN IF NOT EXISTS max_uses_per_customer INTEGER;

-- Una fila por uso real (pago confirmado). (coupon_id, order_id) es único para
-- que los reintentos del webhook de Stripe no cuenten dos veces el mismo pedido.
CREATE TABLE IF NOT EXISTS coupon_usages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  order_id UUID,
  used_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (coupon_id, order_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_email
  ON coupon_usages(coupon_id, customer_email);

-- Incrementa usage_count de forma atómica (se llama desde el webhook).
CREATE OR REPLACE FUNCTION increment_coupon_usage_count(p_coupon_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE coupons
  SET usage_count = COALESCE(usage_count, 0) + 1
  WHERE id = p_coupon_id;
END;
$$ LANGUAGE plpgsql;
