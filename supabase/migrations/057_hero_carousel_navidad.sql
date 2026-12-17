-- ============================================
-- PITAYA LAB - Migración 057
-- Hero de portada: carrusel de 3 láminas (Navidad)
-- ============================================
-- Reemplaza la foto/video único del hero de la home por un carrusel de 3
-- láminas editable desde el admin. Cada lámina incluye imagen, alt, titular,
-- subtítulo y botón (texto + enlace). El componente del store renderiza estas
-- láminas con rotación automática de 5 s, flechas/indicadores en escritorio y
-- swipe en móvil.
--
-- Idempotente: actualiza el hero existente o lo crea si no existe.
-- ============================================

DO $$
DECLARE
  v_slides jsonb := $slides$[
    {
      "image": "/images/hero-1-lavanda-palo-santo.jpg",
      "image_mobile": "/images/hero-movil-1-lavanda-palo-santo.jpg",
      "alt": "Kit de aromaterapia con vela de lavanda y palo santo sobre una mesa de madera",
      "title": "Esta Navidad, regala calma",
      "subtitle": "Kit Aromaterapia Lavanda · Palo Santo",
      "cta_text": "Ver kit",
      "cta_link": "/product/kit-aromaterapia-lavanda-palo-santo",
      "link": ""
    },
    {
      "image": "/images/hero-2-room-spray.jpg",
      "image_mobile": "/images/hero-movil-2-room-spray.jpg",
      "alt": "Kit de room spray con aromas cálidos de ámbar y dulce candela",
      "title": "Aromas cálidos para regalar",
      "subtitle": "Ámbar Cálido · Dulce Candela",
      "cta_text": "Ver kit",
      "cta_link": "/product/kit-2-room-spray-250-ml-ambar-calido-y-dulce-candela",
      "link": ""
    },
    {
      "image": "/images/hero-3-kit-4-velas.jpg",
      "image_mobile": "/images/hero-movil-3-kit-4-velas.jpg",
      "alt": "Kit de cuatro velas aromáticas con copal y vainilla",
      "title": "Luz y calma para compartir",
      "subtitle": "Kit 4 Velas · Copal y Vainilla",
      "cta_text": "Ver kit",
      "cta_link": "/product/kit-4-velas-aromaticas-luz-de-copal-y-vainilla-calidez-decembrina",
      "link": ""
    }
  ]$slides$;
BEGIN
  UPDATE page_sections
  SET
    content = content
      || jsonb_build_object(
        'media_type', 'carousel',
        'slides', v_slides,
        'overlay_gradient', 'bg-gradient-to-r from-earth-950/70 via-earth-950/50 to-transparent',
        'text_align', 'left'
      )
      || '{"media_url":"","media_url_mobile":"","poster_url":""}'::jsonb,
    updated_at = NOW()
  WHERE page = 'home' AND type = 'hero';

  INSERT INTO page_sections (page, type, title, content, settings, sort_order, is_active)
  SELECT
    'home',
    'hero',
    'Hero (Portada)',
    jsonb_build_object(
      'title', 'Esta Navidad, regala calma',
      'subtitle', 'Kit Aromaterapia Lavanda · Palo Santo',
      'badge', '',
      'cta_text', 'Ver kit',
      'cta_link', '/product/kit-aromaterapia-lavanda-palo-santo',
      'cta_secondary_text', '',
      'cta_secondary_link', '',
      'media_type', 'carousel',
      'media_url', '',
      'media_url_mobile', '',
      'poster_url', '',
      'slides', v_slides,
      'bg_color', 'bg-gradient-to-br from-earth-900 via-primary-900 to-earth-900',
      'overlay_gradient', 'bg-gradient-to-r from-earth-950/70 via-earth-950/50 to-transparent',
      'text_align', 'left',
      'content_max_width', 'max-w-3xl'
    ),
    '{"enabled": true, "full_width": true}'::jsonb,
    1,
    true
  WHERE NOT EXISTS (SELECT 1 FROM page_sections WHERE page = 'home' AND type = 'hero');
END $$;
