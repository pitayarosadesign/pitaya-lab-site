-- ============================================
-- PITAYA LAB - Descuento porcentual de producto
-- ============================================
-- Permite aplicar un descuento % a TODAS las variantes de un producto sin
-- reescribir los precios base. Al leer el producto (tienda, catálogo y feed
-- de Google/Meta) el precio se resuelve como:
--   precio final = base x (1 - discount_percent/100)
--   precio tachado = base
-- NULL o 0 = sin descuento (comportamiento actual).
-- ============================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5,2) DEFAULT NULL;

COMMENT ON COLUMN public.products.discount_percent IS
  'Descuento porcentual aplicado a todas las variantes al leer el producto. NULL/0 = sin descuento.';
