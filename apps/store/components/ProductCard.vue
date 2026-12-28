<template>
  <article
    class="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 border border-earth-100 hover:border-primary-200 flex flex-col"
    itemscope
    itemtype="https://schema.org/Product"
  >
    <!-- Imagen del producto (link al detalle) -->
    <NuxtLink
      v-if="productSlug"
      :to="productLink"
      class="relative overflow-hidden aspect-square bg-earth-50 block"
    >
      <img
        :src="optimizedImageUrl"
        :alt="`${productName} - PITAYA LAB`"
        class="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
        loading="lazy"
        decoding="async"
        itemprop="image"
      />
      <span
        v-if="displayBadge"
        class="absolute left-3 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide text-white shadow-sm"
        :class="[badgeStyle, isSeasonal ? 'top-16' : 'top-3']"
      >{{ displayBadge }}</span>
      <span
        v-if="discountPercent"
        class="absolute top-3 right-3 z-10 px-2 py-1 rounded-full bg-red-500 text-white text-[10px] font-bold uppercase tracking-wide shadow-sm"
      >-{{ discountPercent }}%</span>
      <span
        v-if="isSeasonal"
        class="absolute top-3 left-3 z-10 flex items-center justify-center w-12 h-12 bg-white/90 rounded-full shadow-md"
        title="Temporada decembrina"
      >
        <svg viewBox="0 0 32 32" class="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M16 15 C 8 8 2 16 7 19 C 10 21 15 17 16 15 Z" fill="#dc2626"/>
          <path d="M16 15 C 24 8 30 16 25 19 C 22 21 17 17 16 15 Z" fill="#dc2626"/>
          <rect x="14" y="14" width="4" height="4" rx="1.2" fill="#991b1b"/>
          <path d="M14 18 L 10 25 L 15 23 Z" fill="#b91c1c"/>
          <path d="M18 18 L 22 25 L 17 23 Z" fill="#b91c1c"/>
        </svg>
      </span>
      <div class="absolute inset-0 bg-gradient-to-t from-earth-900/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
    </NuxtLink>
    <div v-else class="relative overflow-hidden aspect-square bg-earth-50">
      <img
        :src="optimizedImageUrl"
        :alt="`${productName} - PITAYA LAB`"
        class="w-full h-full object-cover"
        loading="lazy"
        decoding="async"
        itemprop="image"
      />
      <span
        v-if="displayBadge"
        class="absolute left-3 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide text-white shadow-sm"
        :class="[badgeStyle, isSeasonal ? 'top-16' : 'top-3']"
      >{{ displayBadge }}</span>
      <span
        v-if="discountPercent"
        class="absolute top-3 right-3 z-10 px-2 py-1 rounded-full bg-red-500 text-white text-[10px] font-bold uppercase tracking-wide shadow-sm"
      >-{{ discountPercent }}%</span>
      <span
        v-if="isSeasonal"
        class="absolute top-3 left-3 z-10 flex items-center justify-center w-12 h-12 bg-white/90 rounded-full shadow-md"
        title="Temporada decembrina"
      >
        <svg viewBox="0 0 32 32" class="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M16 15 C 8 8 2 16 7 19 C 10 21 15 17 16 15 Z" fill="#dc2626"/>
          <path d="M16 15 C 24 8 30 16 25 19 C 22 21 17 17 16 15 Z" fill="#dc2626"/>
          <rect x="14" y="14" width="4" height="4" rx="1.2" fill="#991b1b"/>
          <path d="M14 18 L 10 25 L 15 23 Z" fill="#b91c1c"/>
          <path d="M18 18 L 22 25 L 17 23 Z" fill="#b91c1c"/>
        </svg>
      </span>
    </div>

    <!-- Información del producto -->
    <div class="p-5 flex flex-col flex-grow">
      <!-- Nombre (link al detalle si tiene slug) -->
      <NuxtLink
        v-if="productSlug"
        :to="productLink"
        class="text-lg font-serif font-bold text-earth-800 mb-2 line-clamp-2 hover:text-primary-600 transition-colors"
        itemprop="name"
      >
        {{ productName }}
      </NuxtLink>
      <h3 v-else class="text-lg font-serif font-bold text-earth-800 mb-2 line-clamp-2" itemprop="name">
        {{ productName }}
      </h3>

      <!-- Insignia de calificación (solo si tiene reseñas aprobadas) -->
      <NuxtLink
        v-if="showRating"
        :to="ratingLink"
        class="inline-flex items-center gap-1 self-start -mt-1 mb-2 text-[13px] font-semibold text-earth-600 hover:text-primary-600 transition-colors"
        :aria-label="`${reviewCount} reseñas con calificación ${formatRating(avgRating)}`"
      >
        <svg class="w-4 h-4 text-amber-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.163c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.539 1.118l-3.367-2.447a1 1 0 00-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.363-1.118L2.062 9.385c-.783-.57-.38-1.81.588-1.81h4.163a1 1 0 00.95-.69l1.286-3.958z"/>
        </svg>
        <span>{{ formatRating(avgRating) }}</span>
        <span class="text-earth-400 font-normal">({{ reviewCount }})</span>
      </NuxtLink>

      <!-- Subtítulo (reemplaza la descripción larga, que se cortaba) -->
      <p
        v-if="subtitle || shortDescription"
        class="text-sm text-earth-600 mb-3 line-clamp-2 flex-grow"
        itemprop="description"
      >
        {{ subtitle || shortDescription }}
      </p>

      <!-- 🌸 Fragancias disponibles (deduplicadas por perfil de aroma) -->
      <div v-if="uniqueFragrances.length" class="mb-3">
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="frag in uniqueFragrances.slice(0, 4)"
            :key="frag.id"
            class="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 text-[11px] font-medium border border-primary-100"
            :title="frag.name"
          >
            {{ frag.name }}
          </span>
          <span
            v-if="uniqueFragrances.length > 4"
            class="inline-flex items-center px-2 py-0.5 rounded-full bg-earth-50 text-earth-500 text-[11px] font-medium"
          >
            +{{ uniqueFragrances.length - 4 }}
          </span>
        </div>
      </div>

      <!-- PRECIO -->
      <div class="mb-4" itemprop="offers" itemscope itemtype="https://schema.org/Offer">
        <p class="text-xl font-bold text-earth-900">
          <template v-if="hasPriceRange && priceFrom != null">Desde ${{ formatPrice(priceFrom) }}</template>
          <template v-else>${{ formatPrice(price) }}</template>
          <span class="text-sm font-normal text-earth-400">MXN</span>
          <span v-if="discountPercent" class="block text-sm font-normal text-earth-400 line-through mt-0.5">${{ formatPrice(compareAtPrice) }} MXN</span>
        </p>
        <meta itemprop="price" :content="String(hasPriceRange && priceFrom != null ? priceFrom : price)" />
        <meta itemprop="priceCurrency" content="MXN" />
        <meta itemprop="availability" :content="isSoldOut ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock'" />
      </div>

      <!-- Botones de acción -->
      <div class="mt-auto pt-3 space-y-2">
        <!-- Agotado -->
        <button
          v-if="isSoldOut"
          type="button"
          disabled
          class="w-full inline-flex items-center justify-center gap-2 bg-earth-200 text-earth-500 px-4 py-3 rounded-xl text-sm font-semibold cursor-not-allowed"
        >
          Agotado
        </button>

        <!-- Cantidad + Agregar al carrito -->
        <div v-else class="flex items-stretch gap-2">
          <div class="flex items-center border border-earth-200 rounded-xl bg-white shrink-0">
            <button
              type="button"
              @click="decrement"
              :disabled="qty <= minQty"
              class="w-8 h-11 flex items-center justify-center text-earth-500 hover:text-earth-700 disabled:opacity-30 transition-colors"
              aria-label="Disminuir cantidad"
            >−</button>
            <span class="w-8 text-center text-sm font-bold text-earth-800">{{ qty }}</span>
            <button
              type="button"
              @click="increment"
              :disabled="!canIncrement"
              class="w-8 h-11 flex items-center justify-center text-earth-500 hover:text-earth-700 disabled:opacity-30 transition-colors"
              aria-label="Aumentar cantidad"
            >+</button>
          </div>
          <button
            @click="addToCart"
            :disabled="!canAdd"
            class="flex-1 inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-all hover:shadow-lg hover:shadow-primary-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"/>
            </svg>
            {{ requiresPersonalization ? 'Personalizar' : 'Agregar' }}
          </button>
        </div>

        <!-- Botón Ver detalle (outline) -->
        <NuxtLink
          v-if="productSlug"
          :to="productLink"
          class="w-full inline-flex items-center justify-center gap-2 border border-earth-200 hover:border-primary-300 text-earth-600 hover:text-primary-700 bg-white hover:bg-primary-50/50 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all active:scale-95"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
          </svg>
          Ver detalle
        </NuxtLink>
      </div>

      <!-- Toast de confirmación -->
      <Transition
        enter-from-class="opacity-0 translate-y-2"
        enter-active-class="transition-all duration-300"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition-all duration-200"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 translate-y-2"
      >
        <div
          v-if="showToast"
          class="absolute bottom-20 left-4 right-4 bg-earth-900 text-white text-xs text-center py-2 px-3 rounded-lg shadow-lg"
        >
          ✅ Agregado al carrito
        </div>
      </Transition>
    </div>
  </article>
</template>

<script setup>
import { badgeLabel, badgeClass } from '~/composables/useBadge'

const cart = useCartStore()

const props = defineProps({
  productName: {
    type: String,
    required: true
  },
  shortDescription: {
    type: String,
    required: true
  },
  subtitle: {
    type: String,
    default: ''
  },
  imageUrl: {
    type: String,
    required: true
  },
  amazonLink: {
    type: String,
    default: null
  },
  productSlug: {
    type: String,
    default: null
  },
  productId: {
    type: [String, Number],
    default: null
  },
  price: {
    type: Number,
    default: 0
  },
  // Precio comparativo (tachado) para calcular el % de descuento.
  compareAtPrice: {
    type: Number,
    default: null
  },
  // Descuento % explícito del producto (discount_percent). Si llega, el badge
  // de descuento se muestra aunque el producto no tenga compare-at manual.
  discountPercent: {
    type: Number,
    default: null
  },
  // Precio mínimo entre variantes (para mostrar "Desde $mín")
  priceFrom: {
    type: Number,
    default: null
  },
  // true si las variantes tienen precios distintos (justifica "Desde")
  hasPriceRange: {
    type: Boolean,
    default: false
  },
  fragrances: {
    type: Array,
    default: () => []
  },
  badge: {
    type: String,
    default: ''
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  // Marca de temporada decembrina: muestra un moño rojo en la tarjeta.
  isSeasonal: {
    type: Boolean,
    default: false
  },
  // Calificación promedio (1-5) de reseñas aprobadas; null = sin reseñas.
  avgRating: {
    type: Number,
    default: null
  },
  // Total de reseñas aprobadas vinculadas al producto.
  reviewCount: {
    type: Number,
    default: 0
  },
  prepDaysMin: {
    type: Number,
    default: null
  },
  prepDaysMax: {
    type: Number,
    default: null
  },
  minOrderQuantity: {
    type: Number,
    default: 1
  },
  requiresPersonalization: {
    type: Boolean,
    default: false
  },
  // Stock disponible (null = no se valida stock, comportamiento previo)
  stock: {
    type: Number,
    default: null
  },
  // SKU del producto (fallback cuando no hay variante vinculada)
  sku: {
    type: String,
    default: null
  },
  // Variantes del producto para vincular "Agregar" a una variante real.
  // Cada variante: { id, name, sku, price, stock, isActive, imageUrl }.
  variants: {
    type: Array,
    default: () => []
  },
  // true = kit virtual: se agrega como producto completo (sin variante) y usa
  // el stock calculado del kit, no el de una variante.
  isKit: {
    type: Boolean,
    default: false
  },
  // Slug de categoría para detectar recuerdos (hechos a mano, siempre disponibles)
  categorySlug: {
    type: String,
    default: ''
  },
  // Query opcional a añadir al enlace de detalle (ej. preselección de aroma)
  linkQuery: {
    type: Object,
    default: () => null
  },
})

const showToast = ref(false)
const minQty = computed(() => Math.max(1, Number(props.minOrderQuantity) || 1))
const qty = ref(minQty.value)

// Variante por defecto para "Agregar": la primera variante activa con stock.
// Si todas están agotadas se conserva la primera activa (el botón quedará
// deshabilitado por stock). Los recuerdos (sobre pedido) se vinculan a su
// primera variante activa sin filtrar por stock, igual que en el carrito.
const defaultVariant = computed(() => {
  // Los kits se agregan completos: nunca se vinculan a una variante.
  if (props.isKit) return null
  const list = Array.isArray(props.variants) ? props.variants : []
  const active = list.filter(v => v && v.isActive !== false)
  if (props.categorySlug === 'recuerdos') return active[0] || null
  return active.find(v => Number(v.stock) > 0) || active[0] || null
})

// Stock vendible (null para recuerdos = sin límite, se hacen bajo pedido).
// Prefiere el stock de la variante por defecto; si no hay variantes usa el
// stock del producto que llega por prop.
const availableStock = computed(() => {
  if (props.isKit) return props.stock != null ? Number(props.stock) : null
  if (props.categorySlug === 'recuerdos') return null
  const v = defaultVariant.value
  if (v && v.stock != null) return Number(v.stock)
  return props.stock != null ? Number(props.stock) : null
})

// Agotado: sin stock y no es recuerdo (los recuerdos se hacen bajo pedido).
const isSoldOut = computed(() => {
  if (props.categorySlug === 'recuerdos') return false
  const st = availableStock.value
  return st != null && st <= 0
})

// Unidades ya agregadas de este mismo producto/variante.
const cartKey = computed(() => String(props.productId || props.productSlug || props.productName))
const inCartQty = computed(() => cart.quantityInCart(cartKey.value, defaultVariant.value?.id ?? null))

// Stock restante considerando lo que ya está en el carrito.
const remainingStock = computed(() =>
  availableStock.value == null ? null : Math.max(0, availableStock.value - inCartQty.value)
)

const canIncrement = computed(() =>
  remainingStock.value == null ? true : qty.value < remainingStock.value
)

const canAdd = computed(() =>
  remainingStock.value == null ? true : remainingStock.value >= minQty.value
)

function decrement() {
  qty.value = Math.max(minQty.value, qty.value - 1)
}

function increment() {
  if (!canIncrement.value) return
  qty.value = qty.value + 1
}

// Imagen optimizada (redimensionada/comprimida por Supabase) para carga rápida
const optimizedImageUrl = computed(() =>
  useOptimizedImage(props.imageUrl, { width: 600, quality: 80 })
)

// Enlace de detalle, añadiendo query si viene (ej. ?aroma=...)
const productLink = computed(() => {
  if (!props.linkQuery) return `/product/${props.productSlug}`
  const qs = new URLSearchParams()
  Object.keys(props.linkQuery).forEach(k => {
    if (props.linkQuery[k] != null) qs.set(k, props.linkQuery[k])
  })
  const query = qs.toString()
  return `/product/${props.productSlug}${query ? `?${query}` : ''}`
})

function formatPrice(price) {
  return Number(price).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatRating(rating) {
  return Number(rating).toFixed(1)
}

// Insignia de calificación: visible solo si hay 1+ reseñas aprobadas.
const showRating = computed(() => props.reviewCount >= 1 && props.avgRating != null)

// Enlace de la insignia: detalle del producto con scroll a la sección de reseñas.
const ratingLink = computed(() => `${productLink.value}#reseñas`)

// Fragancias únicas: un producto con varias presentaciones (125 ml / 250 ml) del
// mismo aroma repetía la píldora; se deduplica por id de perfil (fallback nombre).
const uniqueFragrances = computed(() => {
  const seen = new Map()
  for (const f of props.fragrances || []) {
    const key = f?.id != null ? String(f.id) : String(f?.name || '').trim().toLowerCase()
    if (key && !seen.has(key)) seen.set(key, f)
  }
  return [...seen.values()]
})

// Distintivo visible: el badge manual o, si está vacío, "Best Seller" para destacados.
const displayBadge = computed(() => badgeLabel(props.badge, props.isFeatured))
const badgeStyle = computed(() => badgeClass(displayBadge.value))

// Precio efectivo mostrado (mínimo entre variantes si hay rango "Desde").
const effectivePrice = computed(() =>
  props.hasPriceRange && props.priceFrom != null ? Number(props.priceFrom) : Number(props.price)
)

// % de descuento mostrado en el badge.
const discountPercent = computed(() => {
  // 1) Descuento % explícito del producto (resuelto en el server/cliente).
  const explicit = Number(props.discountPercent)
  if (Number.isFinite(explicit) && explicit > 0) return Math.round(explicit)
  // 2) Fallback: derivar del compare-at vs precio mostrado (descuentos por SKU).
  const comp = Number(props.compareAtPrice)
  const base = effectivePrice.value
  if (!comp || !base || comp <= base) return null
  return Math.round((1 - base / comp) * 100)
})

function addToCart() {
  // Agotado o sin stock restante: no permitir agregar.
  if (isSoldOut.value || !canAdd.value) return

  // Productos que requieren personalización: ir al detalle para personalizar.
  if (props.requiresPersonalization) {
    navigateTo(productLink.value)
    return
  }

  const variant = defaultVariant.value

  cart.addItem({
    id: String(props.productId || props.productSlug || props.productName),
    slug: props.productSlug || '',
    sku: variant?.sku || props.sku || null,
    name: props.productName,
    subtitle: props.subtitle || '',
    price: variant?.price != null ? Number(variant.price) : Number(props.price),
    image: variant?.imageUrl || props.imageUrl,
    variant: variant ? { id: variant.id, name: variant.name } : null,
    quantity: qty.value,
    minOrderQuantity: minQty.value,
    stock: availableStock.value,
    backorder: props.categorySlug === 'recuerdos',
    prepDaysMin: props.prepDaysMin,
    prepDaysMax: props.prepDaysMax,
  })

  qty.value = minQty.value

  // Mostrar toast
  showToast.value = true
  setTimeout(() => { showToast.value = false }, 2000)
}
</script>
