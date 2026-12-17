-- ============================================
-- PITAYA LAB - Migración 058
-- Hero de portada: imágenes móviles 4:5 por lámina
-- ============================================
-- Complementa la 057 con el campo `image_mobile` de cada lámina del carrusel.
-- En móvil el hero se apila (texto marfil arriba + imagen 4:5 abajo) y usa
-- estas imágenes verticales en lugar de recortar las anchas.
--
-- Idempotente: reescribe el array de slides con image_mobile incluido. Puede
-- aplicarse aunque la 057 ya se hubiera ejecutado antes de añadir este campo.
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
        'slides', v_slides
      ),
    updated_at = NOW()
  WHERE page = 'home' AND type = 'hero';
END $$;
