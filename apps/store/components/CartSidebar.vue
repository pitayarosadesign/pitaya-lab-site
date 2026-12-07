<template>
  <Teleport to="body">
    <!-- Overlay (z-[60] para estar arriba del navbar z-50) -->
    <div
      v-if="cart.isOpen && isMounted"
      class="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm transition-opacity"
      @click="cart.closeCart()"
    ></div>

    <!-- Sidebar (z-[60]) -->
    <div
      v-if="isMounted"
      class="fixed top-0 right-0 z-[60] h-dvh w-full max-w-md bg-white shadow-2xl transform transition-transform duration-300 ease-out"
      :class="cart.isOpen ? 'translate-x-0' : 'translate-x-full'"
    >
      <!-- Header -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-earth-100">
        <div>
          <h2 class="text-lg font-serif font-bold text-earth-900">Carrito</h2>
          <p v-if="cart.hasItems" class="text-sm text-earth-400">
            {{ cart.totalItems }} {{ cart.totalItems === 1 ? 'producto' : 'productos' }}
          </p>
        </div>
        <button
          @click="cart.closeCart()"
          class="w-10 h-10 rounded-full bg-earth-100 hover:bg-earth-200 flex items-center justify-center transition-colors"
        >
          <svg class="w-5 h-5 text-earth-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>

      <!-- Contenido + Footer en flex col -->
      <div class="flex flex-col h-[calc(100%-73px)]">
        <!-- 🚚 Barra de progreso doble hito ($299 recoge / $699 domicilio) -->
        <div v-if="cart.hasItems" class="px-6 pt-4 pb-2">
          <div class="rounded-xl p-3" :class="freeShippingUnlocked ? 'bg-green-50' : 'bg-primary-50/70'">
            <p class="text-xs font-medium leading-snug" :class="freeShippingUnlocked ? 'text-green-700' : 'text-primary-700'">
              {{ progressTitle }}
            </p>

            <!-- Barra con dos hitos -->
            <div class="relative mt-2.5 h-2">
              <div class="absolute inset-0 bg-primary-100 rounded-full overflow-hidden">
                <div
                  class="h-full bg-gradient-to-r from-primary-400 to-primary-600 rounded-full transition-all duration-500"
                  :style="{ width: homeProgress + '%' }"
                ></div>
              </div>
              <!-- Hito de recogida en sucursal -->
              <div
                v-if="!noCoverage"
                class="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 bg-white transition-colors"
                :class="pointPostFreeUnlocked ? 'border-primary-600' : 'border-primary-200'"
                :style="{ left: `calc(${pointMilestoneLeft}% - 6px)` }"
                :title="`$${pointPostFreeMin} Recoge cerca de ti`"
              ></div>
              <!-- Hito $699 (domicilio) -->
              <div
                class="absolute top-1/2 -translate-y-1/2 right-0 w-3 h-3 rounded-full border-2 transition-colors"
                :class="freeShippingUnlocked ? 'border-primary-600 bg-primary-600' : 'border-primary-200 bg-white'"
                :title="`$${freeShippingMin} a domicilio`"
              ></div>
            </div>

            <div v-if="!noCoverage" class="flex items-center justify-between mt-1 text-[10px] font-medium text-primary-400">
              <span>Recoge ${{ pointPostFreeMin }}</span>
              <span>Domicilio ${{ freeShippingMin }}</span>
            </div>
            <div v-else class="flex items-center justify-end mt-1 text-[10px] font-medium text-primary-400">
              <span>Domicilio ${{ freeShippingMin }}</span>
            </div>
          </div>
        </div>

        <!-- Items del carrito (scroll) -->
        <div v-if="cart.hasItems" class="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div
            v-for="(item, index) in cart.items"
            :key="`${item.id}-${item.variant?.id || 'default'}`"
            class="flex gap-4 p-3 rounded-xl bg-earth-50/50 hover:bg-earth-50 transition-colors group"
          >
            <!-- Imagen miniatura -->
            <div class="w-20 h-20 rounded-lg overflow-hidden bg-white border border-earth-100 flex-shrink-0 flex items-center justify-center">
              <img
                v-if="item.image"
                :src="useOptimizedImage(item.image, { width: 160, quality: 80 })"
                :alt="item.name"
                class="w-full h-full object-contain p-0.5"
                loading="lazy"
                decoding="async"
              />
              <div v-else class="w-full h-full flex items-center justify-center text-earth-300 text-2xl">
                📦
              </div>
            </div>

            <!-- Info -->
            <div class="flex-1 min-w-0">
              <h4 class="text-sm font-semibold text-earth-800 truncate">{{ item.name }}</h4>
              <p v-if="item.variant" class="text-xs text-earth-400">{{ item.variant.name }}</p>
              <span
                v-if="item.backorder"
                class="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5 mt-1"
              >
                🏭 Sobre pedido
              </span>
              <p class="text-sm font-medium text-earth-900 mt-1">
                ${{ formatPrice(cart.unitPrice(item)) }}
              </p>

              <!-- Cantidad -->
              <div class="flex items-center gap-2 mt-2">
                <button
                  @click="cart.updateQuantity(item.id, item.quantity - 1, item.variant?.id)"
                  :disabled="item.quantity <= (item.minOrderQuantity || 1)"
                  class="w-7 h-7 rounded-full bg-white border border-earth-200 flex items-center justify-center text-earth-500 hover:text-earth-700 hover:border-earth-300 transition-all disabled:opacity-30"
                >
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"/>
                  </svg>
                </button>
                <span class="text-sm font-medium text-earth-800 w-6 text-center">{{ item.quantity }}</span>
                <button
                  @click="cart.updateQuantity(item.id, item.quantity + 1, item.variant?.id)"
                  :disabled="!canIncrementItem(item)"
                  class="w-7 h-7 rounded-full bg-white border border-earth-200 flex items-center justify-center text-earth-500 hover:text-earth-700 hover:border-earth-300 transition-all disabled:opacity-30"
                >
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Precio total y eliminar -->
            <div class="text-right flex flex-col items-end justify-between">
              <button
                @click="cart.removeItem(item.id, item.variant?.id)"
                :title="'Eliminar ' + item.name"
                class="text-earth-300 hover:text-red-500 transition-colors w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-50"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                </svg>
              </button>
              <p class="text-sm font-bold text-earth-900">${{ formatPrice(cart.unitPrice(item) * item.quantity) }}</p>
            </div>
          </div>

          <!-- ✨ Upsell: productos sugeridos para completar/combinar -->
          <div v-if="suggestedProducts.length > 0" class="pt-4 mt-2 border-t border-earth-100">
            <div class="flex items-center gap-2 mb-3">
              <span class="text-lg">✨</span>
              <h4 class="text-sm font-bold text-earth-800">También te puede gustar</h4>
            </div>
            <div class="space-y-2.5">
              <div
                v-for="sug in suggestedProducts"
                :key="sug.id"
                class="flex items-center gap-3 p-2 rounded-xl bg-white border border-earth-100 hover:border-primary-200 shadow-sm transition-all"
              >
                <NuxtLink :to="`/product/${sug.slug}`" class="w-14 h-14 rounded-lg overflow-hidden bg-earth-50 flex-shrink-0">
                  <img v-if="sug.image" :src="useOptimizedImage(sug.image, { width: 160, quality: 80 })" :alt="sug.name" class="w-full h-full object-cover" loading="lazy" decoding="async" />
                  <div v-else class="w-full h-full flex items-center justify-center text-earth-300">📦</div>
                </NuxtLink>
                <div class="flex-1 min-w-0">
                  <NuxtLink :to="`/product/${sug.slug}`" class="block text-sm font-semibold text-earth-800 truncate hover:text-primary-600">
                    {{ sug.name }}
                  </NuxtLink>
                  <p class="text-sm font-bold text-earth-900">${{ formatPrice(sug.price) }}</p>
                  <span v-if="upsellFreeShip(sug)" class="inline-flex items-center gap-1 mt-0.5 text-[10px] font-bold text-green-700 bg-green-50 border border-green-200 rounded-full px-1.5 py-0.5">
                    + Envío gratis en punto
                  </span>
                </div>
                <button
                  @click="addSuggestedToCart(sug)"
                  class="w-9 h-9 flex items-center justify-center rounded-lg bg-primary-600 hover:bg-primary-700 text-white transition-all hover:shadow-md active:scale-95 flex-shrink-0"
                  title="Agregar al carrito"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Carrito vacío -->
        <div v-else class="flex-1 flex items-center justify-center">
          <div class="text-center">
            <p class="text-5xl mb-4">🛒</p>
            <h3 class="text-lg font-semibold text-earth-800 mb-2">Tu carrito está vacío</h3>
            <p class="text-sm text-earth-400 mb-6">Agrega productos para empezar a comprar</p>
            <button
              @click="cart.closeCart()"
              class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-full text-sm font-semibold transition-all"
            >
              Explorar catálogo →
            </button>
          </div>
        </div>

        <!-- Footer con total y checkout (STICKY - siempre visible) -->
        <div v-if="cart.hasItems" class="border-t border-earth-100 px-4 sm:px-6 py-4 bg-white flex-shrink-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
          <!-- ✅ Subtotal -->
          <div class="flex items-center justify-between mb-1">
            <span class="text-sm font-medium text-earth-500">Subtotal</span>
            <span class="text-lg font-bold text-earth-900">${{ cart.formattedTotal }}</span>
          </div>

          <!-- 📍 Mini-validador de C.P. (cobertura de recogida) -->
          <div class="mb-2">
            <template v-if="showCpInput">
              <label for="cart-cp" class="block text-[11px] text-earth-400 mb-1">
                📍 Verifica cobertura de recogida (${{ pointPostFreeMin }} envío gratis):
              </label>
              <div class="flex items-center gap-2">
                <input
                  id="cart-cp"
                  v-model="cpInput"
                  type="text"
                  inputmode="numeric"
                  maxlength="5"
                  placeholder="Ej. 45070"
                  class="w-28 px-3 py-1.5 rounded-lg border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm text-earth-800 font-mono transition-all"
                />
                <span v-if="cpValidating" class="inline-flex items-center gap-1 text-[11px] text-primary-500">
                  <svg class="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Validando…
                </span>
              </div>
            </template>
            <template v-else>
              <div class="flex items-center justify-between text-[11px] text-earth-500">
                <span>
                  📍 C.P. <strong class="text-earth-800">{{ shippingPostalCode }}</strong>
                  ·
                  <span :class="shippingCoverage ? 'text-green-600' : 'text-earth-500'">{{ cpCoverageLabel }}</span>
                </span>
                <button @click="changeCp" class="text-primary-600 hover:text-primary-700 font-medium ml-2 flex-shrink-0">Cambiar</button>
              </div>
            </template>
          </div>

          <!-- 🚚 Envío dinámico -->
          <div class="flex items-start justify-between mb-3">
            <span class="text-xs text-earth-400 pt-0.5">Envío</span>
            <span class="text-right">
              <span class="text-xs font-semibold block" :class="shippingLine.green ? 'text-green-600' : 'text-earth-500'">{{ shippingLine.main }}</span>
              <span v-if="shippingLine.sub" class="text-[11px] text-earth-400 block">{{ shippingLine.sub }}</span>
            </span>
          </div>
          <p v-if="deliveryConfig.enabled && deliveryEstimate" class="text-[12px] text-earth-500 mb-3">
            <span class="mr-1">🚚</span>
            Entrega estimada el
            <strong class="text-earth-700 whitespace-nowrap">{{ deliveryDeadlineText }}</strong>
          </p>

          <!-- Botón de pago -->
          <button
            @click="handleCheckout"
            :disabled="checkoutLoading"
            class="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-2xl transition-all hover:shadow-lg hover:shadow-primary-200 flex items-center justify-center gap-2 text-base"
          >
            <svg v-if="checkoutLoading" class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <svg v-else class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
            </svg>
            {{ checkoutLoading ? 'Procesando...' : 'Ir a pagar' }}
          </button>

          <!-- 🧾 Detalles (colapsable): entrega, nota, desglose y confianza -->
          <div class="mt-2">
            <button
              @click="showPaymentDetails = !showPaymentDetails"
              class="w-full flex items-center justify-between text-xs font-medium text-earth-500 hover:text-primary-600 transition-colors py-2"
              :aria-expanded="showPaymentDetails"
            >
              <span>{{ showPaymentDetails ? 'Ocultar detalles' : 'Ver detalles del pedido' }}</span>
              <svg class="w-4 h-4 transition-transform duration-300" :class="showPaymentDetails ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
              </svg>
            </button>

            <div v-if="showPaymentDetails" class="pt-2 space-y-3">
              <!-- Fecha estimada de recepción -->
              <div
                v-if="deliveryConfig.enabled && deliveryEstimate"
                class="rounded-xl border px-3 py-2.5 text-xs bg-primary-50/60 border-primary-100 text-primary-800"
              >
                <p class="font-bold leading-snug">
                  <span class="mr-1">🚚</span>
                  Entrega estimada el <span class="whitespace-nowrap">{{ deliveryDeadlineText }}</span>
                </p>
                <ul class="mt-1.5 space-y-1 font-normal opacity-90">
                  <li v-if="deliveryEstimate.isBackorder">✨ Elaboración artesanal bajo pedido: Listo en 24-48 hrs hábiles</li>
                  <li>🚚 Envío Express (1-2 días hábiles{{ deliveryEstimate.isBackorder ? ' tras elaboración' : '' }})</li>
                  <li v-if="deliveryConfig.localPickupEnabled">📍 Recolección en sucursal o entrega local: Disponible en 24 hrs{{ deliveryEstimate.isBackorder ? ' tras elaboración' : '' }}</li>
                </ul>
              </div>

              <!-- Desglose -->
              <div class="border-t border-earth-100 pt-3">
                <div class="flex items-center justify-between mb-2">
                  <span class="text-sm font-medium text-earth-600">Subtotal</span>
                  <span class="text-sm font-semibold text-earth-900">${{ cart.formattedTotal }}</span>
                </div>
                <div class="flex items-center justify-between mb-2">
                  <span class="text-sm font-medium text-earth-600">Envío</span>
                  <span class="text-xs font-medium text-earth-500">se calcula al pagar</span>
                </div>
                <div class="flex items-center justify-between pt-2 border-t border-earth-100">
                  <span class="text-base font-bold text-earth-800">Total</span>
                  <span class="text-base font-bold text-earth-900">${{ cart.formattedTotal }}</span>
                </div>
                <p class="text-[11px] text-earth-400 mt-1">IVA incluido · Envío a todo México se calcula con tu código postal</p>
              </div>

              <!-- 🔒 Confianza de pago -->
              <div class="flex items-center justify-center gap-2 text-[11px] text-earth-500">
                <svg class="w-3.5 h-3.5 text-green-600 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
                </svg>
                <span class="inline-flex items-center gap-1">
                  <span class="font-semibold text-[#635BFF]">Stripe</span>
                  : Pago 100% seguro con tarjeta de crédito o débito
                </span>
              </div>
            </div>
          </div>

          <!-- Seguir comprando -->
          <button
            @click="cart.closeCart()"
            class="w-full mt-2 inline-flex items-center justify-center gap-2 text-xs font-medium text-earth-500 hover:text-primary-600 py-1.5 rounded-xl transition-colors"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 12h16m0 0l-6-6m6 6l-6 6"/>
            </svg>
            Seguir comprando
          </button>
        </div>
      </div>
      <!-- /Contenido + Footer -->
    </div>
  </Teleport>
</template>

<script setup>
const cart = useCartStore()
const checkoutLoading = ref(false)
const isMounted = ref(false)

// Controla el desglose de la compra (subtotal/envío) colapsable en el footer
const showPaymentDetails = ref(false)

// 💳 Solo Stripe como proveedor de pago
const paymentProvider = 'stripe'

// Reglas de envío (fuente única: site_config.shipping vía useShipping).
const {
  freeShippingMin,
  shippingFee,
  pointPostFreeMin,
  pointPostPrice,
  subtotal,
  pointPostFreeUnlocked,
  freeShippingUnlocked,
} = useShipping()

// 📍 Contexto de C.P. compartido con el checkout (persistido en localStorage).
const shippingCtx = useShippingContext()
const shippingPostalCode = computed(() => shippingCtx.postalCode.value)
const shippingCoverage = computed(() => shippingCtx.hasPickupCoverage.value)

// ---------- Mini-validador de C.P. ----------
const cpInput = ref('')
const cpValidating = ref(false)
const cpChecked = ref(false)
const cpEditing = ref(false)
let cpTimer = null

const showCpInput = computed(() => !cpChecked.value || cpEditing.value)
const cpCoverageLabel = computed(() =>
  shippingCoverage.value ? 'Con recogida cerca de ti' : 'Sin cobertura de recogida'
)

async function validateCp() {
  const cp = cpInput.value.replace(/\D/g, '').slice(0, 5)
  cpInput.value = cp
  if (cp.length !== 5) return
  cpValidating.value = true
  cpChecked.value = false
  shippingCtx.setContext(cp, null)
  try {
    const res = await $fetch('/api/shipping/coverage', { method: 'POST', body: { postalCode: cp } })
    shippingCtx.setContext(cp, !!res?.hasPickupCoverage)
  } catch (e) {
    // Fallo de red/Envía: se trata como sin cobertura, sin bloquear el carrito.
    shippingCtx.setContext(cp, false)
  } finally {
    cpValidating.value = false
    cpChecked.value = true
    cpEditing.value = false
  }
}

function changeCp() {
  cpEditing.value = true
  cpChecked.value = false
}

watch(cpInput, (v) => {
  const cp = v.replace(/\D/g, '').slice(0, 5)
  if (cp !== v) cpInput.value = cp
  if (cpTimer) clearTimeout(cpTimer)
  if (cp.length === 5) {
    if (cp !== shippingPostalCode.value) cpChecked.value = false
    cpTimer = setTimeout(validateCp, 350)
  } else {
    cpChecked.value = false
  }
})

// ---------- Barra de progreso doble hito ($299 / $699) ----------
const noCoverage = computed(() => shippingCoverage.value === false)
const homeProgress = computed(() => Math.min(100, (subtotal.value / freeShippingMin.value) * 100))
const pointMilestoneLeft = computed(() => Math.min(100, (pointPostFreeMin.value / freeShippingMin.value) * 100))

const progressTitle = computed(() => {
  const s = subtotal.value
  const home = freeShippingMin.value
  const point = pointPostFreeMin.value
  const cov = shippingCoverage.value
  const fmt = (n) => formatPrice(n)

  if (s >= home) return '✅ ¡Envío gratis garantizado!'
  const homeGap = fmt(home - s)

  if (cov == null) {
    if (s < point) return `🚚 ¡Te faltan $${fmt(point - s)} para envío GRATIS con recogida en sucursal! (sujeto a cobertura de C.P.)`
    return `🎉 ¡Desbloqueaste envío GRATIS con recogida en sucursal! (según C.P.) · Agrega $${homeGap} para envío gratis a domicilio.`
  }
  if (cov === true) {
    if (s < point) return `🚚 ¡Te faltan $${fmt(point - s)} para envío GRATIS con recogida en sucursal (C.P. ${shippingPostalCode.value})!`
    return `🎉 ¡Tienes envío GRATIS con recogida en sucursal! Agrega $${homeGap} más para envío gratis a domicilio.`
  }
  return `🚚 ¡Te faltan $${homeGap} para envío GRATIS a domicilio!`
})

// ---------- Línea dinámica de Envío ----------
const shippingLine = computed(() => {
  const s = subtotal.value
  const home = freeShippingMin.value
  const point = pointPostFreeMin.value
  const cov = shippingCoverage.value
  const pp = pointPostPrice.value
  const homeFee = shippingFee.value
  const fmt = (n) => formatPrice(n)

  if (s >= home) return { main: 'Gratis', sub: '', green: true }
  if (cov == null) {
    if (s < point) return { main: `Desde $${fmt(pp)} · según cobertura de C.P.`, sub: '', green: false }
    return { main: `Gratis en sucursal (según C.P.) · $${fmt(homeFee)} domicilio`, sub: '', green: false }
  }
  if (cov === true) {
    if (s < point) return { main: `$${fmt(pp)} (Sucursal) · $${fmt(homeFee)} (Domicilio)`, sub: '', green: false }
    return { main: 'Gratis (Sucursal)', sub: `o $${fmt(homeFee)} a domicilio`, green: true }
  }
  return { main: `$${fmt(homeFee)} (Domicilio)`, sub: '', green: false }
})

// ---------- Badge de upsell "envío gratis en sucursal" ----------
const pointGap = computed(() => Math.max(0, pointPostFreeMin.value - subtotal.value))
function upsellFreeShip(p) {
  return pointGap.value > 0 && shippingCoverage.value !== false && Number(p.price) >= pointGap.value
}

// Stripe es el único método de pago activo (Mercado Pago fue descontinuado)
// Este espacio se deja disponible por si en el futuro se rehabilita la carga
// de configuración de pagos desde site_config.


// ---------- Upsell: productos sugeridos ----------
const suggestedProducts = ref([])

// ¿El producto tiene inventario disponible? Devuelve la variante a agregar
// (o null si está agotado). Distingue kits (stock calculado por componentes),
// productos con variantes (al menos una activa con stock > 0) y recuerdos
// (fabricación bajo pedido, sin límite de stock).
function pickSellable(product) {
  const isRecuerdo = product.categorySlug === 'recuerdos'
  const variants = Array.isArray(product.variants) ? product.variants : []

  // Kits: el stock ya viene calculado a nivel producto (kitStockMap).
  if (product.isKit) {
    if (isRecuerdo) return { variant: null, stock: null }
    const s = product.stock != null ? Number(product.stock) : null
    return s != null && s > 0 ? { variant: null, stock: s } : null
  }

  // Producto con variantes: requiere al menos una variante activa con stock > 0.
  if (variants.length) {
    const available = variants.filter(v =>
      v.isActive !== false && (isRecuerdo ? true : Number(v.stock) > 0)
    )
    if (!available.length) return null
    const v = available[0]
    return { variant: v, stock: isRecuerdo ? null : Number(v.stock) }
  }

  // Inventario directo (sin variantes).
  const s = product.stock != null ? Number(product.stock) : null
  if (isRecuerdo) return { variant: null, stock: null }
  return s != null && s > 0 ? { variant: null, stock: s } : null
}

// Cargar productos sugeridos: excluye agotados y los ya agregados al carrito.
async function loadSuggestedProducts() {
  try {
    const inCartIds = new Set(cart.items.map(i => String(i.id)))
    const inCartSlugs = new Set(cart.items.map(i => i.slug).filter(Boolean))

    const res = await $fetch('/api/products', {
      query: { limit: 100 },
    })
    const all = res?.products || []
    const filtered = all
      .filter(p => !inCartIds.has(String(p.id)) && !inCartSlugs.has(p.slug))
      .map(p => {
        const sell = pickSellable(p)
        return sell ? { ...p, availableVariant: sell.variant, availableStock: sell.stock } : null
      })
      .filter(Boolean)

    suggestedProducts.value = filtered.slice(0, 4)
  } catch (e) {
    console.warn('No se pudieron cargar productos sugeridos:', e)
  }
}

function addSuggestedToCart(product) {
  const isRecuerdo = product.categorySlug === 'recuerdos'
  const v = product.availableVariant || null

  cart.addItem({
    id: String(product.id),
    slug: product.slug || '',
    name: product.name,
    subtitle: product.subtitle || '',
    // Precio de la variante disponible (si aplica); si no, el del producto.
    price: v?.price != null ? Number(v.price) : Number(product.price),
    image: product.image || null,
    variant: v ? { id: v.id, name: v.name } : null,
    sku: v?.sku || product.sku || null,
    quantity: 1,
    stock: isRecuerdo ? null : product.availableStock,
    backorder: isRecuerdo,
    weightKg: product.weightKg ?? null,
    lengthCm: product.lengthCm ?? null,
    widthCm: product.widthCm ?? null,
    heightCm: product.heightCm ?? null,
  })
  // Refrescar sugerencias para quitar el que se acaba de agregar
  loadSuggestedProducts()
}

// ¿Se puede subir el + de este ítem sin superar su stock?
function canIncrementItem(item) {
  const stock = item.stock != null ? Number(item.stock) : null
  if (stock == null || stock <= 0) return true
  return item.quantity < stock
}

function formatPrice(price) {
  return Number(price).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ===== 🚚 Fecha estimada de entrega =====
const deliveryConfig = reactive({ ...DEFAULT_DELIVERY_CONFIG })

// ¿El carrito incluye artículos bajo pedido (sin stock)?
const cartHasBackorder = computed(() => cart.items.some(i => i.backorder))

// Bajo pedido: 2 días hábiles de elaboración + 1-2 días de envío express.
// Con stock: se envía directo (1-2 días hábiles).
const delivery = computed(() =>
  estimateDelivery({ isBackorder: cartHasBackorder.value }, { ...deliveryConfig })
)

// Copia reactiva para el template (se actualiza sola al cambiar la config)
const deliveryEstimate = computed(() => (deliveryConfig.enabled ? delivery.value : null))

// Texto principal
const deliveryDeadlineText = computed(() => delivery.value ? formatDeliveryDeadline(delivery.value) : '')

async function loadDeliveryConfigFromDB() {
  const cfg = await loadDeliveryConfig()
  Object.assign(deliveryConfig, cfg)
}

// Bloquear scroll del body cuando el carrito está abierto
watch(() => cart.isOpen, (open) => {
  if (import.meta.client) {
    document.body.style.overflow = open ? 'hidden' : ''
  }
})

onMounted(() => {
  isMounted.value = true
  loadDeliveryConfigFromDB()
  loadSuggestedProducts()

  // Rehidratar C.P. desde el contexto persistido (si ya se validó antes)
  if (shippingPostalCode.value) {
    cpInput.value = shippingPostalCode.value
    cpChecked.value = shippingCoverage.value !== null
  }
})

// Refrescar sugerencias cuando se abre el carrito o cambia el contenido
watch(
  () => [cart.isOpen, cart.itemCount],
  () => {
    if (cart.isOpen) loadSuggestedProducts()
  }
)

// Limpiar al desmontar
onUnmounted(() => {
  if (import.meta.client) {
    document.body.style.overflow = ''
  }
})

async function handleCheckout() {
  if (cart.items.length === 0) return
  // Cierra el drawer y lleva a la página de checkout, donde el cliente elige
  // método de envío (cotizado en vivo con Envía.com) antes de pagar.
  cart.closeCart()
  await navigateTo('/checkout')
}
</script>
