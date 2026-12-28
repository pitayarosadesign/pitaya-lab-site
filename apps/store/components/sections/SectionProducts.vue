<template>
  <section class="py-20 bg-white/50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="text-center mb-14">
        <span v-if="content.subtitle" class="text-primary-600 font-semibold text-sm uppercase tracking-wider">{{ content.subtitle }}</span>
        <h2 class="text-3xl md:text-4xl font-serif font-bold text-earth-900 mt-2 mb-4">
          {{ content.title || 'Nuestros Productos' }}
        </h2>
        <p v-if="content.description" class="text-earth-600 max-w-2xl mx-auto">
          {{ content.description }}
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ProductCard
          v-for="product in products"
          :key="product.id"
          :product-name="product.name"
          :subtitle="product.subtitle"
          :short-description="product.description"
          :image-url="product.image"
          :amazon-link="product.amazonLink"
          :product-slug="product.slug || product.id"
          :price="product.price"
          :compare-at-price="product.compareAtPrice"
          :discount-percent="product.discountPercent"
          :price-from="product.priceFrom"
          :has-price-range="product.hasPriceRange"
          :product-id="product.dbId"
          :sku="product.sku"
          :variants="product.variants"
          :is-kit="product.isKit"
          :badge="product.badge"
          :is-featured="product.isFeatured"
          :is-seasonal="product.isSeasonal"
          :prep-days-min="product.prepDaysMin"
          :prep-days-max="product.prepDaysMax"
          :min-order-quantity="product.minOrderQuantity"
          :requires-personalization="!!product.personalization?.enabled"
          :stock="product.stock"
          :category-slug="product.categorySlug"
          :avg-rating="product.avgRating"
          :review-count="product.reviewCount"
        />
      </div>

      <div v-if="content.show_view_all" class="text-center mt-10">
        <NuxtLink
          :to="content.view_all_link || '/catalog'"
          class="inline-flex items-center gap-2 text-primary-600 hover:text-primary-700 font-semibold transition-colors"
        >
          {{ content.view_all_text || 'Ver catálogo completo' }}
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
          </svg>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  content: { type: Object, default: () => ({}) },
  settings: { type: Object, default: () => ({}) },
})

const supabase = useNuxtApp().$supabase
const products = ref([])
const maxProducts = computed(() => props.content.max_products || 4)

// Ids "curados" (selección manual de productos concretos). Se guardan como los
// ids reales (UUID) de `products`, porque el selector del admin usa esos ids.
const curatedIds = computed(() => {
  const ids = props.content.product_ids
  return Array.isArray(ids) && ids.length ? ids.filter(Boolean) : []
})

// Ids de "recomendados" (selección manual global en site_config).
const recommendedIds = ref([])

async function loadRecommendedIds() {
  if (!supabase) return
  try {
    const { data, error } = await supabase
      .from('site_config')
      .select('value')
      .eq('key', 'recommended_products')
      .maybeSingle()
    if (error) throw error
    const ids = data?.value
    recommendedIds.value = Array.isArray(ids) ? ids.filter(Boolean) : []
  } catch (e) {
    console.warn('Error cargando productos recomendados:', e.message)
    recommendedIds.value = []
  }
}

// Resuelve el par { price, compareAtPrice } de un ítem (producto o variante).
// Espejo de server/utils/discount.ts para poder mostrar precios tachados en el
// cliente: el home consulta Supabase directo, sin pasar por /api/products.
function resolveItemPrice(basePrice, compareAtPrice, discountPercent) {
  const base = Number(basePrice)
  if (!Number.isFinite(base) || base <= 0) {
    return { price: null, compareAtPrice: null }
  }

  const pct = Number(discountPercent)
  if (!Number.isFinite(pct) || pct <= 0) {
    const compare = compareAtPrice != null ? Number(compareAtPrice) : NaN
    return {
      price: base,
      compareAtPrice: Number.isFinite(compare) && compare > 0 ? compare : null,
    }
  }

  const clamped = Math.min(100, Math.max(0, pct))
  return {
    price: Math.round(base * (1 - clamped / 100) * 100) / 100,
    compareAtPrice: base,
  }
}

// Carga los productos. Prioridad: `product_ids` (curated por sección) → ids
// "recomendados" (site_config) → primeros `max_products` activos por sort_order.
async function loadProducts() {
  if (!supabase) return

  // Prioridad de la sección:
  //   1) product_ids (selección manual)  2) category_slug (filtro por categoría)
  //   3) recommended_products (global)   4) automático (primeros por sort_order)
  await loadRecommendedIds()
  const ids = curatedIds.value.length ? curatedIds.value : recommendedIds.value
  const categorySlug = String(props.content.category_slug || '').trim()

  try {
    // Catálogo visible: menudeo + eventos/recuerdos, solo activos.
    let query = supabase
      .from('products')
      .select('*, product_categories(name, slug), product_images(url, is_primary, sort_order), product_variants(id, name, sku, image_url, price, compare_at_price, stock, is_active)')
      .in('sales_channel', ['directa', 'evento'])
      .eq('is_active', true)

    if (ids.length) {
      query = query.in('id', ids)
      // Sin límite: mostramos exactamente la selección; el orden se respeta abajo.
    } else if (categorySlug) {
      query = query.eq('product_categories.slug', categorySlug)
        .order('sort_order', { ascending: true })
        .limit(maxProducts.value)
    } else {
      query = query.order('sort_order', { ascending: true }).limit(maxProducts.value)
    }

    const { data, error } = await query
    if (error) throw error

    // Calificación promedio y conteo de reseñas APROBADAS por producto.
    const { data: approvedReviews, error: reviewsError } = await supabase
      .from('reviews')
      .select('product_id, rating')
      .eq('status', 'approved')
      .not('product_id', 'is', null)
    if (reviewsError) console.warn('Error cargando reseñas para rating:', reviewsError)

    const reviewAgg = {}
    for (const r of (approvedReviews || [])) {
      const pid = r.product_id
      const rating = Number(r.rating)
      if (!pid || !Number.isFinite(rating) || rating < 1 || rating > 5) continue
      reviewAgg[pid] = reviewAgg[pid] || { sum: 0, count: 0 }
      reviewAgg[pid].sum += rating
      reviewAgg[pid].count += 1
    }

    // Stock de kits virtuales (is_kit): el cliente no puede leer kit_items por
    // RLS, así que se consulta el endpoint server (service role).
    const kitStockMap = new Map()
    const kitProducts = (data || []).filter(p => p.is_kit)
    if (kitProducts.length) {
      try {
        const ids = kitProducts.map(p => p.id)
        const res = await $fetch('/api/kits/stock', { query: { ids } })
        for (const id of ids) {
          if (res?.stock && typeof res.stock[id] === 'number') {
            kitStockMap.set(id, res.stock[id])
          }
        }
      } catch (e) {
        console.warn('No se pudo obtener stock de kits:', e.message)
      }
    }

    // Ordenar según la selección manual (Supabase `.in()` no garantiza el orden).
    let list = (data || []).map(p => {
      const primaryImg = p.product_images?.find(img => img.is_primary) || p.product_images?.[0]

      const variantsRaw = p.product_variants || []
      const productResolved = resolveItemPrice(p.price, p.compare_at_price, p.discount_percent)

      // Rango de precios entre variantes activas (sobre precios YA resueltos,
      // con descuento % y compare-at por SKU).
      const pricedVariants = variantsRaw
        .filter(v => v.is_active !== false && (v.price != null || p.price != null))
        .map(v => resolveItemPrice(v.price != null ? v.price : p.price, v.compare_at_price, p.discount_percent))
        .filter(r => r.price != null && Number.isFinite(r.price) && r.price >= 0)
      const priceFrom = pricedVariants.length ? Math.min(...pricedVariants.map(r => r.price)) : (productResolved.price || 0)
      const hasPriceRange = new Set(pricedVariants.map(r => r.price)).size > 1

      // Precio tachado: el de la variante más barata (la que define el "Desde"),
      // con fallback al compare-at general del producto. Así los descuentos por
      // SKU se ven en el home aunque el producto no tenga compare-at general.
      const minPriced = pricedVariants.length
        ? pricedVariants.reduce((a, b) => (b.price < a.price ? b : a))
        : null
      const compareAtPrice = minPriced?.compareAtPrice != null ? minPriced.compareAtPrice : productResolved.compareAtPrice

      // Variantes reales para vincular el botón "Agregar" de la tarjeta
      // (la tarjeta elige la primera activa con stock). El precio va ya resuelto
      // para que el carrito sume el mismo monto que muestra la card.
      const variants = variantsRaw.map(v => {
        const resolved = resolveItemPrice(v.price != null ? v.price : p.price, v.compare_at_price, p.discount_percent)
        return {
          id: v.id,
          name: v.name,
          sku: v.sku || null,
          price: resolved.price,
          stock: v.stock != null ? Number(v.stock) : null,
          isActive: v.is_active !== false,
          imageUrl: v.image_url || null,
        }
      })

      return {
        id: p.slug || p.id,
        dbId: p.id,
        slug: p.slug,
        name: p.name,
        subtitle: p.subtitle || '',
        description: p.description || '',
        price: productResolved.price ?? 0,
        compareAtPrice,
        discountPercent: p.discount_percent != null ? Number(p.discount_percent) : null,
        priceFrom,
        hasPriceRange,
        sku: p.sku || null,
        variants,
        isKit: !!p.is_kit,
        image: primaryImg?.url || null,
        amazonLink: p.amazon_link || 'https://www.amazon.com.mx/stores/PitayaLab/page/9A7C33BA-7EBF-41E8-9F0F-FEE7FE78A329',
        category: p.product_categories?.name || '',
        categorySlug: p.product_categories?.slug || '',
        stock: kitStockMap.has(p.id) ? kitStockMap.get(p.id) : p.stock,
        badge: p.badge || null,
        isFeatured: p.is_featured,
        isSeasonal: p.is_seasonal || false,
        avgRating: reviewAgg[p.id] ? Math.round((reviewAgg[p.id].sum / reviewAgg[p.id].count) * 10) / 10 : null,
        reviewCount: reviewAgg[p.id] ? reviewAgg[p.id].count : 0,
      }
    })

    if (ids.length) {
      const byId = new Map(list.map(p => [p.dbId, p]))
      list = ids.map(id => byId.get(id)).filter(Boolean)
    }

    // Disponible primero, agotado al final (sort estable: conserva el orden
    // curado/sort_order dentro de cada grupo).
    products.value = list.slice().sort((a, b) =>
      (Number(b.stock) > 0 ? 1 : 0) - (Number(a.stock) > 0 ? 1 : 0)
    )
  } catch (e) {
    console.warn('Error cargando productos:', e.message)
    products.value = []
  }
}

onMounted(loadProducts)
</script>

