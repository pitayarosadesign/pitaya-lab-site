-- 053_review_verified_purchase.sql
-- Marca qué reseñas provienen de una compra verificada (enlace del correo de
-- confirmación con token firmado). Las reseñas directas de la tienda quedan en
-- false. El badge "Compra verificada" solo se muestra cuando es true.

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS verified_purchase boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_reviews_verified_purchase
  ON public.reviews(verified_purchase);
