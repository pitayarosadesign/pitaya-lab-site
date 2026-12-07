import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const { excludeKits } = getQuery(event)

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    let query = supabaseAdmin
      .from('products')
      .select('*, product_categories(name, slug)')

    // Los kits se gestionan en su propia sección; aquí se excluyen del
    // listado plano de productos (evita editarlos como producto normal).
    if (excludeKits === 'true' || excludeKits === '1') {
      query = query.eq('is_kit', false)
    }

    const { data: products, error } = await query.order('created_at', { ascending: false })

    if (error) throw error

    // Obtener imágenes principales
    const productsWithImages = await Promise.all((products || []).map(async (p) => {
      let image = null
      // Primero intentamos la imagen marcada como principal; si no existe,
      // usamos la primera imagen disponible (ordenada por sort_order).
      const { data: images } = await supabaseAdmin
        .from('product_images')
        .select('url, is_primary, sort_order')
        .eq('product_id', p.id)
        .order('is_primary', { ascending: false })
        .order('sort_order', { ascending: true })
        .limit(1)
      if (images && images.length > 0) image = images[0].url
      return {
        id: p.id,
        name: p.name,
        category: p.product_categories?.name || '',
        category_slug: p.product_categories?.slug || '',
        sku: p.sku,
        price: p.price,
        stock: p.stock,
        image,
        is_active: p.is_active,
        is_kit: p.is_kit,
      }
    }))

    return productsWithImages
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})

