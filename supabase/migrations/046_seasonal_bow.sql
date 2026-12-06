-- ============================================================
-- PITAYA LAB - 046 · Marca de temporada decembrina (moño rojo)
-- ============================================================
-- Permite marcar productos y kits como "de temporada" para mostrar
-- un moño rojo en sus tarjetas (catálogo y secciones) en diciembre.

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_seasonal BOOLEAN NOT NULL DEFAULT false;
