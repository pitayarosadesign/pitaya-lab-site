<template>
  <div>
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">💬 Reseñas de clientes</h1>
        <p class="text-sm text-gray-500 mt-1">Revisa, aprueba o elimina las reseñas que recibes de tus clientes.</p>
      </div>

      <!-- Filtros -->
      <div class="flex gap-2">
        <button
          v-for="t in tabs"
          :key="t.value"
          @click="activeTab = t.value; loadReviews()"
          class="px-4 py-2 text-sm font-medium rounded-lg border transition-colors"
          :class="activeTab === t.value ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'"
        >
          {{ t.label }}
          <span v-if="t.value === 'pending'" class="ml-1 text-xs opacity-80">({{ pendingCount }})</span>
        </button>
      </div>
    </div>

    <!-- Generador de enlace de reseña -->
    <div class="bg-white rounded-2xl border border-gray-200 p-5 mb-6">
      <div class="flex items-center gap-2 mb-2">
        <span class="text-lg">🔗</span>
        <h2 class="text-sm font-semibold text-gray-900">Compartir enlace de reseña</h2>
      </div>
      <p class="text-xs text-gray-500 mb-4">
        Genera el enlace para que tus clientes dejen su reseña desde WhatsApp o cualquier medio. Si escribes el producto, el formulario se abrirá con ese producto ya prellenado. Si agregas el teléfono del cliente, el botón de WhatsApp abrirá el chat directo con ese número.
      </p>
      <div class="flex flex-col sm:flex-row gap-3">
        <input
          v-model="genProduct"
          type="text"
          placeholder="Producto (opcional). Ej: Bruma Solara"
          class="flex-1 px-4 py-2.5 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
        />
        <input
          v-model="genPhone"
          type="tel"
          placeholder="Teléfono del cliente (opcional)"
          class="w-full sm:w-56 px-4 py-2.5 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
        />
        <div class="flex gap-2">
          <button
            @click="copyReviewLink(genProduct, 'gen')"
            class="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {{ copiedId === 'gen' ? '¡Copiado!' : 'Copiar enlace' }}
          </button>
          <button
            @click="openWhatsappReview(genProduct)"
            class="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Enviar por WhatsApp
          </button>
        </div>
      </div>
      <div class="mt-3 flex items-center gap-2">
        <input
          :value="generatedReviewLink"
          readonly
          class="flex-1 px-3 py-2 rounded-lg bg-gray-50 border border-gray-100 text-xs text-gray-500 font-mono"
        />
        <button
          @click="copyReviewLink(genProduct, 'gen')"
          class="shrink-0 text-xs text-primary-600 hover:text-primary-700 font-medium"
        >
          Copiar
        </button>
      </div>
    </div>

    <!-- Loader -->
    <div v-if="loading" class="text-center py-16">
      <div class="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto"></div>
      <p class="text-gray-500 mt-4">Cargando reseñas...</p>
    </div>

    <!-- Vacío -->
    <div v-else-if="reviews.length === 0" class="bg-white rounded-2xl border border-gray-200 p-12 text-center">
      <div class="text-5xl mb-4">⭐</div>
      <h3 class="text-lg font-semibold text-gray-900 mb-1">Aún no hay reseñas</h3>
      <p class="text-gray-500 text-sm">
        Cuando un cliente deje una reseña en la tienda, aparecerá aquí para que la apruebes.
      </p>
    </div>

    <!-- Lista de reseñas -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <div
        v-for="review in reviews"
        :key="review.id"
        class="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
      >
        <!-- Foto del producto -->
        <div v-if="review.image_url" class="aspect-[4/3] bg-gray-50 overflow-hidden">
          <img :src="useOptimizedImage(review.image_url, { width: 300, quality: 75, format: 'webp' })" :alt="`Foto de ${review.name || 'cliente'}`" class="w-full h-full object-cover" loading="lazy" />
        </div>

        <div class="p-5">
          <!-- Badge estado -->
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="review.status === 'approved' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'"
              >
                {{ review.status === 'approved' ? '✅ Aprobada' : '⏳ Pendiente' }}
              </span>
              <span
                v-if="review.verified_purchase"
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-100"
                title="Reseña enviada desde el enlace de compra verificada"
              >
                ✓ Compra verificada
              </span>
              <span
                v-if="!review.product_id"
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-600 border border-red-100"
                title="Esta reseña no está vinculada a ningún producto"
              >
                ⚠️ Sin vincular
              </span>
            </div>
            <span class="text-xs text-gray-400">{{ formatDate(review.created_at) }}</span>
          </div>

          <!-- Estrellas -->
          <div class="flex items-center gap-0.5 mb-2">
            <svg v-for="n in 5" :key="n" class="w-4 h-4" :class="n <= review.rating ? 'text-amber-400' : 'text-gray-200'" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
            </svg>
            <span class="text-xs text-gray-400 ml-1">{{ review.rating }}.0</span>
          </div>

          <!-- Comentario -->
          <p class="text-gray-700 text-sm leading-relaxed mb-4">"{{ review.comment }}"</p>

          <!-- Autor -->
          <div class="flex items-center gap-3 pt-4 border-t border-gray-100">
            <div class="w-9 h-9 rounded-full bg-gradient-to-br from-primary-100 to-amber-100 flex items-center justify-center text-primary-700 font-bold text-sm flex-shrink-0">
              {{ (review.name || '?').charAt(0).toUpperCase() }}
            </div>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-gray-900 truncate">{{ review.name }}</p>
              <p v-if="review.product" class="text-xs text-gray-400 truncate">{{ review.product }}</p>
              <p v-if="review.email" class="text-xs text-gray-400 truncate">{{ review.email }}</p>
            </div>
          </div>

          <!-- Vinculación manual de producto -->
          <div class="mt-4">
            <label class="text-xs font-medium text-gray-500 block mb-1">Producto vinculado</label>
            <select
              :value="review.product_id || ''"
              :disabled="changingId === review.id"
              @change="linkProduct(review, $event.target.value)"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none disabled:opacity-50"
            >
              <option value="">— Sin vincular —</option>
              <option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
          </div>

          <!-- Acciones -->
          <div class="flex gap-2 mt-4">
            <button
              @click="toggleVerified(review)"
              :disabled="changingId === review.id"
              class="px-3 py-2 text-sm font-medium rounded-lg border transition-colors disabled:opacity-50"
              :class="review.verified_purchase ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100' : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'"
              :title="review.verified_purchase ? 'Quitar marca de compra verificada' : 'Marcar como compra verificada'"
            >
              {{ review.verified_purchase ? '✓ Verificada' : 'Marcar verificada' }}
            </button>
            <button
              v-if="review.status !== 'approved'"
              @click="approveReview(review)"
              :disabled="changingId === review.id"
              class="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {{ changingId === review.id ? 'Aprobando...' : '✅ Aprobar' }}
            </button>
            <button
              @click="deleteReview(review)"
              :disabled="changingId === review.id"
              class="flex-1 bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              🗑️ Eliminar
            </button>
            <button
              @click="copyReviewLink(review.product, review.id)"
              class="flex-1 bg-gray-50 hover:bg-gray-100 text-gray-600 text-sm font-medium py-2 rounded-lg transition-colors"
            >
              {{ copiedId === review.id ? '¡Copiado!' : '🔗 Copiar link' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
const loading = ref(true)
const reviews = ref([])
const activeTab = ref('pending')
const changingId = ref(null)
const products = ref([])

const config = useRuntimeConfig()
const storeUrl = config.public.storeUrl || 'https://www.pitayalab.com.mx'
const whatsappNumber = config.public.whatsappNumber || '523333856064'

const genProduct = ref('')
const genPhone = ref('')
const copiedId = ref(null)

// Construye el enlace de reseña (genérico o con producto prellenado)
function reviewLinkFor(product) {
  const p = (product || '').trim()
  const base = storeUrl.replace(/\/$/, '')
  return p ? `${base}/resena?producto=${encodeURIComponent(p)}` : `${base}/resena`
}

const generatedReviewLink = computed(() => reviewLinkFor(genProduct.value))

async function copyReviewLink(product, id) {
  const link = reviewLinkFor(product)
  try {
    await navigator.clipboard.writeText(link)
  } catch (e) {
    // Fallback para navegadores/contextos sin API de portapapeles
    const ta = document.createElement('textarea')
    ta.value = link
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
  copiedId.value = id
  setTimeout(() => {
    if (copiedId.value === id) copiedId.value = null
  }, 2000)
}

// Normaliza el teléfono a formato internacional para wa.me
function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('52') && digits.length >= 12) return digits
  if (digits.length === 10) digits = '52' + digits
  return digits
}

function openWhatsappReview(product) {
  const link = reviewLinkFor(product)
  const message = `Hola, me ayudaría muchísimo que dejaras tu reseña de tu compra PITAYA LAB: ${link}`
  const to = normalizePhone(genPhone.value) || whatsappNumber
  window.open(`https://wa.me/${to}?text=${encodeURIComponent(message)}`, '_blank')
}

const tabs = [
  { value: 'pending', label: '⏳ Pendientes' },
  { value: 'approved', label: '✅ Aprobadas' },
  { value: 'all', label: 'Todas' },
]

const pendingCount = computed(() => reviews.value.filter(r => r.status !== 'approved').length)

async function loadReviews() {
  loading.value = true
  try {
    const url = activeTab.value === 'all' ? '/api/reviews' : `/api/reviews?status=${activeTab.value}`
    const res = await $fetch(url)
    reviews.value = res?.reviews || []
  } catch (e) {
    console.error('Error cargando reseñas:', e)
    reviews.value = []
    alert('Error al cargar reseñas: ' + (e?.data?.message || e.message))
  } finally {
    loading.value = false
  }
}

async function approveReview(review) {
  if (!confirm('¿Aprobar esta reseña? Se mostrará en la tienda.')) return
  changingId.value = review.id
  try {
    const res = await $fetch(`/api/reviews/${review.id}`, {
      method: 'PUT',
      body: { status: 'approved' },
    })
    if (res?.review) {
      await loadReviews()
    }
  } catch (e) {
    alert('Error al aprobar: ' + (e?.data?.message || e.message))
  } finally {
    changingId.value = null
  }
}

// Marca o quita la insignia de "compra verificada" manualmente.
async function toggleVerified(review) {
  changingId.value = review.id
  try {
    const res = await $fetch(`/api/reviews/${review.id}`, {
      method: 'PUT',
      body: { verified_purchase: !review.verified_purchase },
    })
    if (res?.review) {
      const idx = reviews.value.findIndex(r => r.id === review.id)
      if (idx !== -1) reviews.value[idx] = res.review
    }
  } catch (e) {
    alert('Error al actualizar: ' + (e?.data?.message || e.message))
  } finally {
    changingId.value = null
  }
}

async function deleteReview(review) {
  if (!confirm('¿Eliminar esta reseña definitivamente?')) return
  changingId.value = review.id
  try {
    await $fetch(`/api/reviews/${review.id}`, { method: 'DELETE' })
    await loadReviews()
  } catch (e) {
    alert('Error al eliminar: ' + (e?.data?.message || e.message))
  } finally {
    changingId.value = null
  }
}

// Carga los productos activos para el selector de vinculación manual.
async function loadProducts() {
  try {
    const list = await $fetch('/api/products/list')
    products.value = (list || []).filter(p => p.is_active !== false)
  } catch (e) {
    console.error('Error cargando productos:', e)
    products.value = []
  }
}

// Vincula (o desvincula) una reseña a un producto concreto.
async function linkProduct(review, productId) {
  changingId.value = review.id
  try {
    const res = await $fetch(`/api/reviews/${review.id}`, {
      method: 'PUT',
      body: { product_id: productId || null },
    })
    if (res?.review) {
      const idx = reviews.value.findIndex(r => r.id === review.id)
      if (idx !== -1) reviews.value[idx] = res.review
    }
  } catch (e) {
    alert('Error al vincular producto: ' + (e?.data?.message || e.message))
  } finally {
    changingId.value = null
  }
}

function formatDate(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
}

onMounted(() => {
  loadReviews()
  loadProducts()
})
</script>
