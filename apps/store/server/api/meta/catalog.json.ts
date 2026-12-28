/**
 * 📤 PITAYA LAB - Meta Catalog Feed (Instagram/Facebook Shopping)
 * ===============================================================
 * Genera el feed JSON de productos para el catálogo de Meta
 * Ruta: GET /api/meta/catalog.json
 */

import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const supabase = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { data: products, error } = await supabase
      .from('products')
      .select(`
        *,
        product_categories(name, slug),
        product_images(url, alt_text, sort_order, is_primary),
        product_variants(id, name, sku, gtin, price, compare_at_price, stock, image_url, is_active)
      `)
      .eq('sales_channel', 'directa')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })

    if (error) throw error

    const BASE_URL = 'https://www.pitayalab.com.mx'
    const NOW = new Date().toISOString()

    const items = []

    for (const product of products) {
      if (!product.price || product.price <= 0) continue

      const images = product.product_images || []
      const primaryImage = images.find(img => img.is_primary) || images[0]
      const productImageLink = primaryImage?.url
        ? (primaryImage.url.startsWith('http') ? primaryImage.url : `${BASE_URL}${primaryImage.url}`)
        : `${BASE_URL}/images/brand/logo-pitayalab.png`
      const productUrl = `${BASE_URL}/product/${product.slug}`
      const variants = (product.product_variants || []).filter(v => v.is_active !== false)

      // Construye un item del feed. `price` es el precio anclado/original y
      // `salePrice` el precio con descuento (mismo criterio que el feed de
      // Google Merchant: tachado = original, actual = sale_price).
      const buildItem = ({ id, title, imageLink, gtin, price, salePrice, stock }) => ({
        id,
        title,
        description: product.long_description || product.description || product.name,
        link: productUrl,
        image_link: imageLink,
        additional_image_links: images
          .filter(img => !img.is_primary && img.url)
          .map(img => img.url.startsWith('http') ? img.url : `${BASE_URL}${img.url}`),
        availability: stock > 0
          ? 'in stock'
          : (product.allow_backorder ? 'preorder' : 'out of stock'),
        price: `${price} MXN`,
        sale_price: salePrice != null ? `${salePrice} MXN` : undefined,
        brand: product.brand || 'PITAYA LAB',
        condition: product.google_condition || 'new',
        gtin: gtin || undefined,
        mpn: product.mpn || undefined,
        google_product_category: product.google_product_category || undefined,
        product_type: product.product_categories?.name || undefined,
        shipping: {
          country: 'MX',
          service: product.free_shipping ? 'Gratis' : 'Estándar',
          price: product.free_shipping ? '0.00 MXN' : '75.00 MXN',
        },
        shipping_weight: product.weight_kg ? `${product.weight_kg} kg` : undefined,
        custom_label_0: product.is_featured ? 'Destacado' : undefined,
        custom_label_1: product.product_categories?.slug || undefined,
      })

      if (variants.length > 0) {
        // Producto con variantes: un item por variante (SKU). Así los descuentos
        // por SKU se reflejan en el feed y el `id` coincide con los content_ids
        // (sku || id) que mandan los eventos del píxel.
        for (const variant of variants) {
          const base = variant.price || product.price
          const resolved = resolvePrice(base, variant.compare_at_price || product.compare_at_price, product.discount_percent)
          const price = resolved.price
          if (!price || price <= 0) continue
          const compareAtPrice = resolved.compareAtPrice
          const imageLink = variant.image_url
            ? (variant.image_url.startsWith('http') ? variant.image_url : `${BASE_URL}${variant.image_url}`)
            : productImageLink
          const stock = variant.stock ?? product.stock

          items.push(buildItem({
            id: variant.sku || product.sku || product.id,
            title: `${product.name} - ${variant.name}`,
            imageLink,
            gtin: variant.gtin || null,
            price: compareAtPrice && compareAtPrice > price ? compareAtPrice : price,
            salePrice: compareAtPrice && compareAtPrice > price ? price : undefined,
            stock,
          }))
        }
      } else {
        // Producto sin variantes: item único a nivel producto.
        const resolved = resolvePrice(product.price, product.compare_at_price, product.discount_percent)
        const price = resolved.price ?? product.price
        const compareAtPrice = resolved.compareAtPrice

        items.push(buildItem({
          id: product.sku || product.id,
          title: `${product.name}${product.subtitle ? ' - ' + product.subtitle : ''}`,
          imageLink: productImageLink,
          gtin: product.gtin || undefined,
          price: compareAtPrice && compareAtPrice > price ? compareAtPrice : price,
          salePrice: compareAtPrice && compareAtPrice > price ? price : undefined,
          stock: product.stock,
        }))
      }
    }

    const feed = {
      id: 'pitaya-lab-catalog',
      title: 'PITAYA LAB - Catálogo de Productos',
      description: 'Productos botánicos biodegradables: velas de soya, aceites aromáticos y brumas.',
      link: BASE_URL,
      updated: NOW,
      items,
    }

    setHeader(event, 'Content-Type', 'application/json; charset=UTF-8')
    setHeader(event, 'Cache-Control', 'public, max-age=3600')

    return feed
  } catch (e) {
    console.error('Error generando feed Meta:', e)
    throw createError({ statusCode: 500, message: 'Error generando feed' })
  }
})
