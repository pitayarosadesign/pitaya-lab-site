import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const { slug } = event.context.params

  const supabase = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    // Normalizar slug: quitar guiones al inicio/final y espacios
    const cleanSlug = slug.trim().replace(/^-+|-+$/g, '')

    const { data: product, error } = await supabase
      .from('products')
      .select('*, product_categories(name, slug, prep_days_min, prep_days_max), product_images(url, alt_text, sort_order, is_primary), product_variants(*, product_id, fragrance_profile_id, fragrance_profiles(name, emoji, subtitle, slug, image_url, experience, notes, description, inspiracion, olfactive_family))')
      .in('sales_channel', ['directa', 'evento'])
      .eq('slug', cleanSlug)
      .eq('is_active', true)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        throw createError({ statusCode: 404, message: 'Producto no encontrado' })
      }
      throw error
    }

    const images = product.product_images || []
    const primaryImage = images.find(img => img.is_primary) || images[0]
    const variants = product.product_variants || []

    // Precio resuelto del producto (descuento % aplicado al leer, sin tocar base).
    const productResolved = resolvePrice(product.price, product.compare_at_price, product.discount_percent)

    // Stock de kit virtual (calculado desde sus componentes).
    const kitStock = (await getKitStockMap(supabase, [product.id])).get(product.id)
    const isKit = !!kitStock

    // Reseñas APROBADAS vinculadas a este producto.
    const { data: reviews, error: reviewsError } = await supabase
      .from('reviews')
      .select('id, name, rating, comment, image_url, created_at, verified_purchase')
      .eq('product_id', product.id)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
    if (reviewsError) console.warn('Error cargando reseñas del producto:', reviewsError)

    const approved = (reviews || []) as any[]
    const reviewCount = approved.length
    const avgRating = reviewCount > 0
      ? Math.round((approved.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviewCount) * 10) / 10
      : null

    return {
      product: {
        id: product.id,
        sku: product.sku,
        name: product.name,
        slug: product.slug,
        isKit: isKit,
        subtitle: product.subtitle,
        description: product.description,
        longDescription: product.long_description,
        price: productResolved.price,
        compareAtPrice: productResolved.compareAtPrice,
        category: product.product_categories?.name || '',
        categorySlug: product.product_categories?.slug || '',
        image: primaryImage?.url || null,
        images: images.map(img => ({
          id: img.id,
          url: img.url,
          altText: img.alt_text,
          isPrimary: img.is_primary,
        })),
        variants: variants.map(v => {
          const fp = v.fragrance_profiles
          // Precio resuelto de la variante: si la variante no define precio se
          // usa el del producto; el % de descuento aplica sobre ese base.
          const variantBase = v.price != null ? v.price : product.price
          const vp = resolvePrice(variantBase, v.compare_at_price, product.discount_percent)
          // Adjuntar datos del perfil aromático (notas, experiencia, emoji) si
          // la variante está vinculada a un perfil de fragancia.
          return {
            id: v.id,
            name: v.name,
            sku: v.sku,
            gtin: v.gtin || null,
            description: v.description,
            imageUrl: v.image_url,
            colorHex: v.color_hex,
            price: vp.price,
            compareAtPrice: vp.compareAtPrice,
            stock: isKit ? kitStock.stock : v.stock,
            isActive: v.is_active,
            // Campos del modelo flexible de variantes (dimensiones)
            optionType1: v.option_type_1 || null,
            optionValue1: v.option_value_1 || null,
            optionType2: v.option_type_2 || null,
            optionValue2: v.option_value_2 || null,
            fragrance: fp ? {
              id: fp.id,
              name: fp.name,
              emoji: fp.emoji || '',
              subtitle: fp.subtitle || '',
              slug: fp.slug,
              image: fp.image_url || null,
              experience: fp.experience || '',
              notes: fp.notes || '',
              hotelReference: fp.inspiracion || '',
              family: fp.olfactive_family || null,
            } : null,
          }
        }),
        stock: isKit ? kitStock.stock : product.stock,
        trackInventory: product.track_inventory,
        allowBackorder: product.allow_backorder,
        isFeatured: product.is_featured,
        badge: product.badge || null,
        prepDaysMin: product.prep_days_min ?? product.product_categories?.prep_days_min ?? null,
        prepDaysMax: product.prep_days_max ?? product.product_categories?.prep_days_max ?? null,
        amazonLink: product.amazon_link,
        amazonAsin: product.amazon_asin,
        amazonPrice: product.amazon_price,
        weightKg: product.weight_kg,
        lengthCm: product.length_cm,
        widthCm: product.width_cm,
        heightCm: product.height_cm,
        requiresShipping: product.requires_shipping,
        freeShipping: product.free_shipping,
        gtin: product.gtin,
        brand: product.brand,
        // 🎨 Personalización
        personalization: product.personalization || null,
        minOrderQuantity: product.quantity_options?.length ? Math.min(...product.quantity_options) : (product.min_order_quantity || 1),
        packLabel: product.pack_label || null,
        quantityOptions: product.quantity_options || [],
        features: [],
        avgRating,
        reviewCount,
        reviews: approved.map(r => ({
          id: r.id,
          name: r.name,
          rating: r.rating,
          comment: r.comment,
          imageUrl: r.image_url,
          createdAt: r.created_at,
          verifiedPurchase: r.verified_purchase,
        })),
      }
    }
  } catch (e) {
    if (e.statusCode) throw e
    throw createError({ statusCode: 500, message: e.message })
  }
})
