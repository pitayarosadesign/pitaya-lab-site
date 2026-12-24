import { createClient } from '@supabase/supabase-js'

// Tablas/columnas donde pueden guardarse URLs de media de Supabase Storage.
// El borrado se salta si el archivo sigue referenciado en alguna de ellas,
// para no romper secciones que reutilicen la misma imagen/video.
const REFERENCE_TABLES = [
  { table: 'page_sections', column: 'content' },
  { table: 'products', column: 'image' },
  { table: 'products', column: 'images' },
  { table: 'product_images', column: 'url' },
  { table: 'product_variants', column: 'image_url' },
  { table: 'fragrance_profiles', column: 'image_url' },
  { table: 'site_config', column: 'value' },
  { table: 'reviews', column: 'image' },
]

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)
  const url = body?.url

  // Extraer la ruta dentro del bucket; rechazar rutas con segmentos raros.
  const rawPath = typeof url === 'string' ? url.split('/product-images/')[1] : undefined
  const path = rawPath ? rawPath.split(/[?#]/)[0] : undefined
  if (!path || path.startsWith('/') || path.split('/').includes('..')) {
    throw createError({ statusCode: 400, message: 'URL inválida' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // No borrar si el archivo sigue referenciado en alguna tabla.
  for (const { table, column } of REFERENCE_TABLES) {
    const { data } = await supabaseAdmin.from(table).select(column)
    const stillUsed = (data || []).some((row) =>
      JSON.stringify(row?.[column]).includes(path)
    )
    if (stillUsed) {
      return { success: true, skipped: true, path, reason: 'aún referenciado' }
    }
  }

  const { error } = await supabaseAdmin.storage.from('product-images').remove([path])
  if (error) throw createError({ statusCode: 500, message: error.message })

  return { success: true, skipped: false, path }
})
