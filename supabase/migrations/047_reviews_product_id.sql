-- 047_reviews_product_id.sql
-- Vincula reseñas a productos (reviews.product_id -> products.id).
-- La columna es nullable para no romper registros antiguos; `product` (texto)
-- se mantiene como respaldo.

-- 1) Columna con clave foránea
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES public.products(id) ON DELETE SET NULL;

-- 2) Índice para consultar reseñas por producto
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON public.reviews(product_id);

-- 3) Backfill: empareja por nombre (ignora mayúsculas y espacios extra).
--    Si dos productos comparten el mismo nombre, se asigna el primero; el
--    panel admin permite corregir manualmente esos casos.
UPDATE public.reviews r
SET product_id = p.id
FROM public.products p
WHERE r.product_id IS NULL
  AND r.product IS NOT NULL
  AND btrim(r.product) <> ''
  AND lower(btrim(p.name)) = lower(btrim(r.product));
