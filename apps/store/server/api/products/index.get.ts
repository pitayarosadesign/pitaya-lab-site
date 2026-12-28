import { createClient } from '@supabase/supabase-js'


export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const { category, featured, limit, search, channel } = getQuery(event)

  // Cliente con service role para leer productos (incluyendo inactivos si es necesario)
  const supabase = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    // channel determina qué canal se consulta:
    //   sin canal          -> solo menudeo/directa (tienda y catálogo público)
    //   'directa'          -> producto público de menudeo
    //   'evento'           -> recuerdos para el cotizador /b2b
    //   'mayoreo'          -> reservado a futuro
    const allowed = ['directa', 'evento', 'mayoreo']
    const channelValue = allowed.includes(String(channel)) ? String(channel) : null

    let query = supabase
      .from('products')
      .select('*, product_categories(name, slug, prep_days_min, prep_days_max), product_images(url, alt_text, sort_order, is_primary), product_variants(id, name, sku, image_url, fragrance_profile_id, price, compare_at_price, stock, is_active, fragrance_profiles(id, name, emoji, subtitle, slug, image_url, experience, notes, description))')
      .eq('is_active', true)

    // Sin canal explícito, la tienda pública muestra solo menudeo (directa).
    // Los recuerdos (evento) viven en /b2b y se consultan con ?channel=evento.
    if (channelValue) {
      query = query.eq('sales_channel', channelValue)
    } else {
      query = query.eq('sales_channel', 'directa')
    }

    query = query.order('sort_order', { ascending: true, nullsFirst: false })

    // Filtro por categoría
    if (category) {
      query = query.eq('product_categories.slug', category)
    }

    // Búsqueda por texto (nombre, subtítulo, descripción, SKU)
    if (search) {
      const q = String(search).trim().replace(/[%_,\\]/g, ' ').trim()
      if (q) {
        const pattern = `%${q}%`
        query = query.or(`name.ilike.${pattern},subtitle.ilike.${pattern},description.ilike.${pattern},sku.ilike.${pattern}`)
      }
    }

    // Solo destacados
    if (featured === 'true') {
      query = query.eq('is_featured', true)
    }

    // Límite
    if (limit) {
      query = query.limit(parseInt(limit))
    }

    const { data: products, error } = await query

    if (error) throw error

    // Calificación promedio y conteo de reseñas APROBADAS por producto.
    const { data: approvedReviews, error: reviewsError } = await supabase
      .from('reviews')
      .select('product_id, rating')
      .eq('status', 'approved')
      .not('product_id', 'is', null)
    if (reviewsError) console.warn('Error cargando reseñas para rating:', reviewsError)

    const reviewAgg: Record<string, { sum: number; count: number }> = {}
    for (const r of (approvedReviews || []) as any[]) {
      const pid = r.product_id as string
      const rating = Number(r.rating)
      if (!pid || !Number.isFinite(rating) || rating < 1 || rating > 5) continue
      reviewAgg[pid] = reviewAgg[pid] || { sum: 0, count: 0 }
      reviewAgg[pid].sum += rating
      reviewAgg[pid].count += 1
    }

    // Stock de kits virtuales (calculado desde sus componentes).
    const kitStockMap = await getKitStockMap(supabase, (products || []).map(p => p.id))

    // Formatear respuesta
    const formatted = (products || []).map(p => {
      const images = p.product_images || []
      const primaryImage = images.find(img => img.is_primary) || images[0]

      // Fragancias disponibles del producto (desde sus variantes vinculadas a perfiles aromáticos)
      const variants = p.product_variants || []

      // Precios resueltos (descuento % aplicado al leer, sin tocar base).
      const productResolved = resolvePrice(p.price, p.compare_at_price, p.discount_percent)

      // Rango de precios entre variantes activas (para mostrar "Desde $mín"),
      // calculado sobre los precios YA descontados.
      const pricedVariants = variants
        .filter(v => v.is_active !== false && (v.price != null || p.price != null))
        .map(v => {
          const base = v.price != null ? v.price : p.price
          const resolved = resolvePrice(base, v.compare_at_price, p.discount_percent)
          return { price: resolved.price, compareAtPrice: resolved.compareAtPrice }
        })
        .filter(r => r.price != null && Number.isFinite(r.price) && r.price >= 0)
      const priceFrom = pricedVariants.length ? Math.min(...pricedVariants.map(r => r.price)) : (productResolved.price || 0)
      const hasPriceRange = new Set(pricedVariants.map(r => r.price)).size > 1

      // Precio tachado de la tarjeta: corresponde a la variante más barata (la
      // que define el "Desde"), para que los descuentos por SKU se vean en home
      // y catálogo aunque el producto no tenga compare-at general.
      const minPricedVariant = pricedVariants.length
        ? pricedVariants.reduce((a, b) => (b.price < a.price ? b : a))
        : null
      const compareAtPrice = minPricedVariant?.compareAtPrice != null
        ? minPricedVariant.compareAtPrice
        : productResolved.compareAtPrice

      const fragrances = variants
        .filter(v => v.fragrance_profiles)
        .map(v => ({
          id: v.fragrance_profiles.id,
          name: v.fragrance_profiles.name,
          slug: v.fragrance_profiles.slug,
          emoji: v.fragrance_profiles.emoji || '',
          subtitle: v.fragrance_profiles.subtitle || '',
          image: v.fragrance_profiles.image_url || null,
          experience: v.fragrance_profiles.experience || '',
          notes: v.fragrance_profiles.notes || '',
          description: v.fragrance_profiles.description || '',
        }))

      // Imagen propia de la variante por aroma (la elegida de la galería del
      // producto en el admin). Mapea fragrance_profile_id -> image_url de la
      // variante. Se usa para mostrar la foto correcta al filtrar por aroma.
      const variantImageByFragrance = {}
      variants.forEach(v => {
        if (v.fragrance_profile_id && v.image_url) {
          variantImageByFragrance[v.fragrance_profile_id] = v.image_url
        }
      })

      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        slug: p.slug,
        subtitle: p.subtitle,
        description: p.description,
        longDescription: p.long_description,
        price: productResolved.price,
        priceFrom,
        hasPriceRange,
        compareAtPrice,
        isSeasonal: p.is_seasonal,
        category: p.product_categories?.name || '',
        categorySlug: p.product_categories?.slug || '',
        image: primaryImage?.url || null,
        images: images.map(img => ({
          url: img.url,
          altText: img.alt_text,
          isPrimary: img.is_primary,
        })),
        fragrances,
        variantImageByFragrance,
        isKit: kitStockMap.has(p.id),
        variants: variants.map(v => {
          const base = v.price != null ? v.price : p.price
          const vp = resolvePrice(base, v.compare_at_price, p.discount_percent)
          return {
            id: v.id,
            name: v.name,
            sku: v.sku || null,
            price: vp.price,
            compareAtPrice: vp.compareAtPrice,
            stock: v.stock,
            isActive: v.is_active !== false,
          }
        }),
        stock: kitStockMap.has(p.id) ? kitStockMap.get(p.id).stock : p.stock,
        isFeatured: p.is_featured,
        badge: p.badge || null,
        prepDaysMin: p.prep_days_min ?? p.product_categories?.prep_days_min ?? null,
        prepDaysMax: p.prep_days_max ?? p.product_categories?.prep_days_max ?? null,
        personalization: p.personalization || null,
        minOrderQuantity: p.quantity_options?.length ? Math.min(...p.quantity_options) : (p.min_order_quantity || 1),
        packLabel: p.pack_label || null,
        quantityOptions: p.quantity_options || [],
        amazonLink: p.amazon_link,
        amazonAsin: p.amazon_asin,
        amazonPrice: p.amazon_price,
        weightKg: p.weight_kg,
        lengthCm: p.length_cm,
        widthCm: p.width_cm,
        heightCm: p.height_cm,
        requiresShipping: p.requires_shipping,
        freeShipping: p.free_shipping,
        gtin: p.gtin,
        brand: p.brand,
        publishedAt: p.published_at,
        avgRating: reviewAgg[p.id] ? Math.round((reviewAgg[p.id].sum / reviewAgg[p.id].count) * 10) / 10 : null,
        reviewCount: reviewAgg[p.id] ? reviewAgg[p.id].count : 0,
      }
    })

    return { products: formatted }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
