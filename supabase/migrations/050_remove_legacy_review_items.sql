-- ============================================
-- PITAYA LAB - Migración 050
-- Quitar reseñas heredadas (manuales) de la sección "reviews"
-- ============================================
-- Las reseñas ya no se editan manualmente en el editor de sitio.
-- La única fuente son las reseñas de la tabla `reviews` (aprobadas
-- desde el panel "Reseñas de clientes"). Esta migración limpia el
-- array `items` que quedó guardado en las secciones tipo "reviews".
-- ============================================

UPDATE page_sections
SET content = content - 'items'
WHERE type = 'reviews';
