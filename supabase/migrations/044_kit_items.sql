-- ============================================================
-- PITAYA LAB - 044 · Kits virtuales (bundles por disponibilidad)
-- ============================================================
-- OBJETIVO
--   Permitir armar "kits" (bundles) a partir de productos con stock.
--   Un kit es un producto normal (products) con su propio SKU, marcado
--   is_kit = true, cuya disponibilidad se CALCULA desde el stock de sus
--   componentes (kit_items) y no desde su propio campo stock.
--   Envía Fulfillment registra el kit con su SKU y lo ensambla desde su panel.

-- 1) Marca de kit en products
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_kit BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_products_is_kit ON products(is_kit)
  WHERE is_kit = true;

-- 2) Componentes del kit (receta). quantity >= 1.
CREATE TABLE IF NOT EXISTS kit_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  component_product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (kit_product_id, component_product_id)
);

CREATE INDEX IF NOT EXISTS idx_kit_items_kit ON kit_items(kit_product_id);
