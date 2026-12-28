-- ============================================================
-- PITAYA LAB - 059 · Tipo de inspiración del aroma
-- ============================================================
-- Añade fragrance_profiles.inspiracion_tipo para clasificar la
-- inspiración de cada aroma (hotel, spa, destino, concepto) y así
-- poder agrupar la guía de aromas por inspiración (nueva vista en
-- /aromas). Idempotente.
-- ============================================================

-- ------------------------------------------------------------------
-- 1) Columna con CHECK (vocabulario cerrado, como olfactive_family)
-- ------------------------------------------------------------------
ALTER TABLE fragrance_profiles
  ADD COLUMN IF NOT EXISTS inspiracion_tipo TEXT
    CHECK (inspiracion_tipo IN ('hotel', 'spa', 'destino', 'concepto'));

COMMENT ON COLUMN fragrance_profiles.inspiracion_tipo
  IS 'Tipo de inspiración del aroma (hotel|spa|destino|concepto). Define la agrupación de la vista "Por inspiración" en /aromas. NULL = sin inspiración.';

CREATE INDEX IF NOT EXISTS idx_fp_inspiracion_tipo ON fragrance_profiles(inspiracion_tipo)
  WHERE inspiracion_tipo IS NOT NULL;

-- ------------------------------------------------------------------
-- 2) Backfill: clasificar el catálogo actual a partir de su `inspiracion`
--    (se hace por slug, identificador estable). Los aromas no listados
--    quedan en NULL y se clasifican desde el admin.
-- ------------------------------------------------------------------

-- Hoteles & Resorts
UPDATE fragrance_profiles SET inspiracion_tipo = 'hotel' WHERE slug IN (
  'xcaret',            -- Xcaret
  'vidanta',           -- Vidanta
  'maderas-del-eden',  -- Aman
  'jazmin-blanco',     -- Aman Kyoto
  'westin-oasis',      -- Hotel Westin
  'aura-grand',        -- Ritz-Carlton
  'sabanas-de-seda'    -- Aura Grand
);

-- Spas & Bienestar
UPDATE fragrance_profiles SET inspiracion_tipo = 'spa' WHERE slug IN (
  'six-senses-kiyosumi' -- Six Senses (Spa de Lujo Zen)
);

-- Conceptos (marca / lujo editorial, p. ej. "Colección Exclusiva")
UPDATE fragrance_profiles SET inspiracion_tipo = 'concepto' WHERE slug IN (
  'te-blanco',
  'zen-spa',
  'gran-lujo'
);

-- Notas:
--   • 'destino' queda vacío por ahora (sin aromas con esa inspiración);
--     la opción ya está disponible en el CHECK para futuros aromas.
--   • 'brisa-de-mar' (referencia "Abreikote") queda NULL pendiente de
--     confirmar si es hotel o destino.
