-- ============================================
-- PITAYA LAB - Cupones: solo nuevos clientes
-- ============================================
-- Agrega la opción "solo nuevos clientes" (primer pedido) a los cupones.
-- findValidCoupon la valida contra public.customers (total_orders > 0):
-- si el email ya tiene al menos una compra registrada, el cupón no aplica.
-- ============================================

ALTER TABLE coupons
  ADD COLUMN IF NOT EXISTS new_customer_only BOOLEAN NOT NULL DEFAULT false;

-- Cupón de bienvenida (pop-up 10% primer pedido). Idempotente.
INSERT INTO coupons (code, description, discount_type, discount_value, new_customer_only, max_uses_per_customer, is_active)
VALUES ('BIENVENIDO10', '10% de descuento en el primer pedido (pop-up de bienvenida)', 'percentage', 10, true, 1, true)
ON CONFLICT (code) DO NOTHING;
