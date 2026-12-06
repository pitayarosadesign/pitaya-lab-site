-- ============================================================
-- PITAYA LAB - 045 · Kits: el componente es una VARIANTE (SKU)
-- ============================================================
-- Un kit se arma con SKUs específicos (ej. Room Spray 250 ml), no con el
-- producto genérico. kit_items pasa a referenciar product_variants.
-- kit_items está vacío al momento de esta migración, por lo que se recrea.

DROP TABLE IF EXISTS kit_items;

CREATE TABLE kit_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  component_variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (kit_product_id, component_variant_id)
);

CREATE INDEX IF NOT EXISTS idx_kit_items_kit ON kit_items(kit_product_id);
