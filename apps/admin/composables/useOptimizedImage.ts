/**
 * useOptimizedImage
 * ----------------
 * PASSTHROUGH (sin transformaciones de imagen).
 *
 * Antes reescribía las URLs de Supabase Storage al endpoint de transformación
 * (`/storage/v1/render/image/...`) para servir WebP en tamaños estándar
 * (160/400/800/1600 px, calidad 80). Se desactivó porque el proyecto de
 * Supabase no tiene habilitada "Image Transformations" y ese endpoint devuelve
 * `403 FeatureNotEnabled`, lo que rompía TODAS las imágenes y vistas previas.
 *
 * Ahora devuelve la URL tal cual viene de Supabase
 * (`/storage/v1/object/public/...`), que sí funciona. Para no perder
 * rendimiento, sube los archivos ya optimizados:
 *   - Hasta 1600 px en el lado mayor (WebP o JPEG, calidad ~80).
 *   - Productos: cuadradas 1:1 (ideal 1600x1600).
 *
 * Se conserva la firma (url + opciones) para no tocar los componentes que la
 * usan; las opciones (width/height/quality/format) se ignoran.
 */
export function useOptimizedImage(
  url?: string | null,
  opts: { width?: number; height?: number; quality?: number; format?: string } = {}
): string {
  void opts
  if (!url) return ''
  return url
}
