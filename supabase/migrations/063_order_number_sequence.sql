-- ============================================
-- PITAYA LAB - Número de pedido atómico (PIT-XXXX)
-- ============================================
-- Antes, el número se calculaba con "lee el último pedido y suma 1" en tres
-- lugares distintos (webhook de Stripe, create B2B y quote B2B). Dos checkouts
-- concurrentes podían calcular el mismo número y chocar contra el UNIQUE de
-- orders.order_number (el segundo insert fallaba).
--
-- Ahora se usa una SECUENCIA de Postgres: nextval() es atómico y nunca entrega
-- el mismo valor a dos transacciones. Contrapartida aceptable: si un insert
-- falla, el número queda consumido (los huecos en la numeración son normales).
-- ============================================

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq AS BIGINT START WITH 1001;

-- Arranca la secuencia por encima del mayor PIT-XXXX ya existente. Solo la
-- adelanta, nunca la retrocede (re-ejecutable sin perder números).
DO $$
DECLARE
  v_max BIGINT;
  v_last BIGINT;
  v_called BOOLEAN;
BEGIN
  SELECT COALESCE(
    MAX(NULLIF(regexp_replace(order_number, '\D', '', 'g'), '')::BIGINT),
    1000
  ) INTO v_max
  FROM public.orders;

  IF v_max IS NULL OR v_max < 1000 THEN
    v_max := 1000;
  END IF;

  SELECT last_value, is_called INTO v_last, v_called FROM public.order_number_seq;

  IF NOT v_called OR v_last < v_max THEN
    PERFORM setval('public.order_number_seq', v_max, true);
  END IF;
END $$;

-- Devuelve el siguiente número de pedido (PIT-XXXX). Atómico y seguro ante
-- concurrencia: lo usan el webhook de Stripe y los dos endpoints B2B.
CREATE OR REPLACE FUNCTION public.next_order_number()
RETURNS TEXT AS $$
  SELECT 'PIT-' || nextval('public.order_number_seq');
$$ LANGUAGE sql;

GRANT EXECUTE ON FUNCTION public.next_order_number() TO service_role;
