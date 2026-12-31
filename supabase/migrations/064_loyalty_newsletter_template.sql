-- ============================================
-- PITAYA LAB - Plantilla de newsletter: anuncio de lealtad
-- ============================================
-- Siembra la plantilla "Puntos PITAYA" en site_config.newsletter_templates
-- para poder enviarla desde admin › Clientes › Enviar newsletter.
-- Es un anuncio genérico del programa (sin token ni saldo personalizado), para
-- todos los clientes registrados salvo los dados de baja del newsletter.
-- Idempotente por nombre: no pisa plantillas existentes ni se duplica.
-- ============================================

DO $body$
DECLARE
  v_templates JSONB := '[]'::jsonb;
  v_new JSONB;
BEGIN
  SELECT value INTO v_templates
  FROM public.site_config
  WHERE key = 'newsletter_templates';

  IF v_templates IS NULL OR jsonb_typeof(v_templates) <> 'array' THEN
    v_templates := '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_templates) t
    WHERE t->>'name' = 'Puntos PITAYA'
  ) THEN
    v_new := jsonb_build_object(
      'id', 'loyalty-points-v1',
      'name', 'Puntos PITAYA',
      'subject', 'Cada compra te devuelve puntos',
      'intro', $intro$Hola:

Queremos agradecerte por ser parte de PITAYA LAB. Por eso estrenamos PITAYA PUNTOS: un programa que te devuelve algo en cada compra.

Así funciona: 1 punto por cada $10 MXN que pagas. Sin tarjeta de lealtad, sin registro y sin app. Compras con tu correo y los puntos se suman solos en cada pedido pagado.

Con tus puntos puedes cambiar:
• 80 puntos → envío gratis
• 150 puntos → $100 de descuento
• 250 puntos → 15% de descuento

El canje te da un cupón exclusivo de un solo uso, que se aplica solo en tu siguiente compra. Y en el correo de confirmación de cada pedido te llega el botón «Ver mis puntos» para revisar tu saldo.

Tus puntos no caducan. Los cupones que canjeas sí, entre 45 y 60 días.

Te esperamos en la tienda.$intro$,
      'heroImage', '',
      'productIds', '[]'::jsonb,
      'ctaLabel', 'Ir a la tienda',
      'ctaUrl', 'https://www.pitayalab.com.mx/catalog'
    );

    v_templates := v_templates || jsonb_build_array(v_new);

    INSERT INTO public.site_config (key, value)
    VALUES ('newsletter_templates', v_templates)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
  END IF;
END $body$;
