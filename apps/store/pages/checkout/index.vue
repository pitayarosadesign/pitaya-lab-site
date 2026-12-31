<template>
  <div class="min-h-screen bg-earth-50/60">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-28 lg:pb-10">
      <!-- Encabezado -->
      <div class="mb-8">
        <NuxtLink to="/catalog" class="text-sm text-earth-500 hover:text-primary-600 transition-colors">
          ← Volver a la tienda
        </NuxtLink>
        <h1 class="text-3xl md:text-4xl font-serif font-bold text-earth-900 mt-2">Finalizar compra</h1>
        <p class="text-earth-500 mt-1">Datos de envío y método de entrega</p>
      </div>

      <!-- Carrito vacío -->
      <div v-if="!cart.hasItems" class="bg-white rounded-2xl border border-earth-100 p-10 text-center">
        <p class="text-5xl mb-4">🛒</p>
        <h2 class="text-xl font-serif font-bold text-earth-900 mb-2">Tu carrito está vacío</h2>
        <p class="text-earth-500 mb-6">Agrega productos antes de continuar con el pago.</p>
        <NuxtLink to="/catalog" class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-full text-sm font-semibold transition-all">
          Explorar catálogo
        </NuxtLink>
      </div>

      <!-- Checkout -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        <!-- Columna izquierda: formulario + método de envío -->
        <div class="lg:col-span-3 space-y-6">
          <!-- Contacto y dirección -->
          <div class="bg-white rounded-2xl border border-earth-100 p-6 space-y-4">
            <h2 class="text-lg font-serif font-bold text-earth-900">1. Datos de envío</h2>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-sm font-medium text-earth-700 mb-1">Nombre completo *</label>
                <input v-model="form.name" type="text" placeholder="Nombre y apellido" class="w-full px-4 py-2.5 rounded-xl border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all" />
              </div>
              <div>
                <label class="block text-sm font-medium text-earth-700 mb-1">Teléfono *</label>
                <input
                  v-model="form.phone"
                  type="tel"
                  placeholder="10 dígitos"
                  :class="form.phone && !phoneValid ? 'border-red-300' : 'border-earth-200'"
                  class="w-full px-4 py-2.5 rounded-xl border focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all"
                  @input="form.phone = form.phone.replace(/[^\d+]/g, '').slice(0, 13)"
                />
                <p v-if="form.phone && !phoneValid" class="text-xs text-red-600 mt-1">Ingresa un teléfono válido (10 dígitos)</p>
              </div>
              <div class="md:col-span-2">
                <label class="block text-sm font-medium text-earth-700 mb-1">Email *</label>
                <input v-model="form.email" type="email" placeholder="tu@correo.com" :class="form.email && !emailValid ? 'border-red-300' : 'border-earth-200'" class="w-full px-4 py-2.5 rounded-xl border focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all" @blur="scheduleCapture" />
                <p v-if="form.email && !emailValid" class="text-xs text-red-600 mt-1">Ingresa un correo válido (ej. nombre@correo.com)</p>
              </div>
              <div>
                <label class="block text-sm font-medium text-earth-700 mb-1">Código postal *</label>
                <input
                  v-model="form.postalCode"
                  type="text"
                  inputmode="numeric"
                  maxlength="5"
                  placeholder="00000"
                  class="w-full px-4 py-2.5 rounded-xl border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all"
                  @input="form.postalCode = form.postalCode.replace(/\D/g, '').slice(0, 5)"
                />
                <p v-if="resolvedLocation" class="text-xs text-primary-600 mt-1">
                  📍 {{ resolvedLocation.city }}, {{ resolvedLocation.state }}
                </p>
              </div>
              <div>
                <label class="block text-sm font-medium text-earth-700 mb-1">
                  Calle y número <span v-if="streetRequired" class="text-red-500">*</span> <span class="text-earth-400 font-normal">(para domicilio)</span>
                </label>
                <input
                  v-model="form.street"
                  type="text"
                  placeholder="Calle, número"
                  :class="streetRequired && !streetValid ? 'border-red-300' : 'border-earth-200'"
                  class="w-full px-4 py-2.5 rounded-xl border focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all"
                />
                <p v-if="streetRequired && !streetValid" class="text-xs text-red-600 mt-1">Requerido para envío a domicilio</p>
              </div>
              <div class="md:col-span-2">
                <label class="block text-sm font-medium text-earth-700 mb-1">Colonia / referencias <span class="text-earth-400 font-normal">(para domicilio)</span></label>
                <input v-model="form.district" type="text" placeholder="Colonia, referencias" class="w-full px-4 py-2.5 rounded-xl border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all" />
              </div>
            </div>
          </div>

          <!-- Método de envío -->
          <div class="bg-white rounded-2xl border border-earth-100 p-6 space-y-4">
            <h2 class="text-lg font-serif font-bold text-earth-900">2. Método de envío</h2>

            <div class="space-y-3">
              <button
                v-for="m in visibleMethods"
                :key="m.key"
                type="button"
                @click="selectedMethod = m.key"
                class="w-full text-left flex items-start gap-3 p-4 rounded-xl border-2 transition-all"
                :class="selectedMethod === m.key ? 'border-primary-500 bg-primary-50/60' : 'border-earth-100 hover:border-primary-200 bg-white'"
              >
                <span class="w-5 h-5 mt-0.5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                  :class="selectedMethod === m.key ? 'border-primary-600' : 'border-earth-300'">
                  <span v-if="selectedMethod === m.key" class="w-2.5 h-2.5 rounded-full bg-primary-600"></span>
                </span>
                <span class="flex-1">
                  <span class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-earth-900 text-sm">{{ m.label }}</span>
                    <span class="text-sm font-bold" :class="m.price > 0 ? 'text-earth-900' : 'text-green-600'">
                      {{ m.price > 0 ? formatPrice(m.price) : 'Gratis' }}
                    </span>
                  </span>
                  <span class="block text-xs text-earth-500 mt-0.5">
                    {{ m.typeText }} · Entrega {{ m.deliveryEstimate }}
                    <template v-if="m.deliveryDate"> ({{ formatDate(m.deliveryDate) }})</template>
                    <template v-if="quoteLoading && !quote"> · cotizando…</template>
                  </span>
                </span>
              </button>

              <p v-if="!pointPostFreeUnlocked" class="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
                📍 Recoge cerca de ti es gratis desde ${{ formatPrice(pointPostFreeMin) }}; debajo se cobra la tarifa de Envía.
              </p>

              <p v-if="pickupUnavailable" class="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
                {{ pickupUnavailableMessage }}
              </p>

              <!-- 📦 Recoge cerca de ti: elegir sucursal de recogida -->
              <div v-if="selectedMethod === 'pickup' && !pickupUnavailable && pickupCheapest" class="rounded-xl border border-primary-100 bg-primary-50/40 p-4 space-y-3">
                <template v-if="pickupBranches.length">
                  <p class="text-sm font-semibold text-earth-800">📦 Elige dónde recoger tu pedido</p>
                  <label
                    v-for="b in pickupBranches"
                    :key="b.id"
                    class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors"
                    :class="selectedBranch?.id === b.id ? 'border-primary-300 bg-white' : 'border-earth-200 bg-white/60 hover:border-primary-200'"
                  >
                    <input v-model="selectedBranchId" type="radio" :value="b.id" class="mt-1 text-primary-600 focus:ring-primary-500" />
                    <span class="text-xs text-earth-700">
                      <span class="block font-semibold text-earth-900">{{ b.name }}</span>
                      <span class="block text-earth-500">{{ b.carrierName }} · {{ b.address || 'Sucursal' }}</span>
                    </span>
                  </label>
                </template>
                <template v-else>
                  <p class="text-sm font-semibold text-earth-800">📦 Recoges en la sucursal más cercana de {{ pickupCarrierName }}</p>
                  <p class="text-xs text-earth-500">
                    Te avisaremos por correo cuando tu paquete esté listo para recoger, con la dirección de la sucursal.
                  </p>
                </template>
              </div>
            </div>
          </div>

          <!-- 3. Nota y regalo (colapsado por defecto: una sola línea desplegable) -->
          <div class="bg-white rounded-2xl border border-earth-100">
            <button
              type="button"
              @click="orderExtrasOpen = !orderExtrasOpen"
              :aria-expanded="orderExtrasOpen"
              class="w-full flex items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <span class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-earth-700">
                <span class="text-primary-600 font-bold">{{ orderExtrasOpen ? '−' : '+' }}</span>
                <span>
                  Agregar nota o marcar como regalo
                  <span class="text-earth-400 font-normal">(opcional)</span>
                </span>
                <!-- Indicador cuando hay contenido guardado y la sección está colapsada -->
                <span
                  v-if="!orderExtrasOpen && hasOrderExtras"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-primary-600"
                >
                  <span class="w-1.5 h-1.5 rounded-full bg-primary-500" aria-hidden="true"></span>
                  (agregado)
                </span>
              </span>
              <svg
                class="w-4 h-4 text-earth-400 flex-shrink-0 transition-transform"
                :class="orderExtrasOpen ? 'rotate-180' : ''"
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
              </svg>
            </button>

            <div v-if="orderExtrasOpen" class="px-5 pb-5 space-y-4 border-t border-earth-100 pt-4">
              <div>
                <label class="block text-sm font-medium text-earth-700 mb-1">Nota para tu pedido <span class="text-earth-400 font-normal">(opcional)</span></label>
                <textarea
                  :value="cart.orderNote"
                  @input="cart.setOrderNote($event.target.value)"
                  rows="2"
                  maxlength="500"
                  placeholder="Instrucciones de entrega, referencias, etc."
                  class="w-full px-4 py-2.5 rounded-xl border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm resize-none transition-all"
                ></textarea>
                <p class="text-[11px] text-earth-400 mt-1 text-right">{{ (cart.orderNote || '').length }}/500</p>
              </div>

              <div class="border-t border-earth-100 pt-4 space-y-3">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input v-model="form.isGift" type="checkbox" class="w-4 h-4 rounded border-earth-300 text-primary-600 focus:ring-primary-500" />
                  <span class="text-sm font-medium text-earth-800">🎁 Este pedido es un regalo</span>
                </label>
                <div v-if="form.isGift">
                  <label class="block text-sm font-medium text-earth-700 mb-1">Dedicatoria <span class="text-earth-400 font-normal">(la incluiremos en el paquete)</span></label>
                  <textarea
                    v-model="form.giftMessage"
                    rows="2"
                    maxlength="300"
                    placeholder="Ej. Para Ana, ¡feliz cumpleaños! Con cariño…"
                    class="w-full px-4 py-2.5 rounded-xl border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm resize-none transition-all"
                  ></textarea>
                  <p class="text-[11px] text-earth-400 mt-1 text-right">{{ (form.giftMessage || '').length }}/300</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Columna derecha: resumen -->
        <div class="lg:col-span-2">
          <div class="bg-white rounded-2xl border border-earth-100 p-6 space-y-4 lg:sticky lg:top-6">
            <h2 class="text-lg font-serif font-bold text-earth-900">Resumen</h2>

            <ul class="space-y-3 max-h-72 overflow-y-auto pr-1">
              <li v-for="item in cart.items" :key="item.id + (item.variant?.id || '')" class="flex items-center gap-3">
                <div class="w-14 h-14 rounded-lg overflow-hidden bg-earth-50 flex-shrink-0">
                  <img v-if="item.image" :src="item.image" :alt="item.name" class="w-full h-full object-cover" loading="lazy" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-medium text-earth-900 truncate">{{ item.name }}{{ item.variant ? ' · ' + item.variant.name : '' }}</p>
                  <p class="text-xs text-earth-400">Cant. {{ item.quantity }}</p>
                </div>
                <span class="text-sm font-semibold text-earth-900">${{ formatPrice(item.price * item.quantity) }}</span>
              </li>
            </ul>

            <div class="border-t border-earth-100 pt-3 space-y-2 text-sm">
              <div class="flex items-center justify-between">
                <span class="text-earth-600">Subtotal</span>
                <span class="font-semibold text-earth-900">${{ cart.formattedTotal }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-earth-600">Envío</span>
                <span v-if="shippingPrice > 0" class="font-semibold text-earth-900">${{ formatPrice(shippingPrice) }}</span>
                <span v-else class="font-semibold text-green-600">Gratis</span>
              </div>
              <!-- 🎟️ Cupón: indicador si ya está aplicado, campo si no -->
              <div v-if="appliedCoupon" class="flex items-center justify-between text-green-700">
                <span class="flex items-center gap-1.5">
                  🎟️ {{ appliedCoupon.code }}
                  <button type="button" @click="removeCoupon" class="text-[11px] text-earth-400 hover:text-red-500 underline">quitar</button>
                </span>
                <span class="font-semibold">−${{ formatPrice(discountAmount) }}</span>
              </div>
              <div v-else class="flex items-center gap-2">
                <input
                  v-model="couponInput"
                  type="text"
                  placeholder="Cupón (ej. BIENVENIDA10)"
                  class="flex-1 min-w-0 px-3 py-2 rounded-lg border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all"
                  @keyup.enter="applyCoupon(couponInput.trim())"
                />
                <button
                  type="button"
                  @click="applyCoupon(couponInput.trim())"
                  :disabled="couponChecking || !couponInput.trim()"
                  class="px-3 py-2 rounded-lg bg-earth-100 hover:bg-earth-200 disabled:opacity-50 text-sm font-semibold text-earth-700 transition-colors flex-shrink-0"
                >
                  {{ couponChecking ? '…' : 'Aplicar' }}
                </button>
              </div>
              <p v-if="couponError" class="text-xs text-red-600">{{ couponError }}</p>
              <div class="flex items-center justify-between pt-2 border-t border-earth-100 text-base">
                <span class="font-bold text-earth-800">Total</span>
                <span class="font-bold text-earth-900">${{ formatPrice(totalToPay) }}</span>
              </div>
              <p class="text-[11px] text-earth-400">IVA incluido</p>
            </div>

            <button
              @click="handlePay"
              :disabled="!canPay || checkoutLoading"
              class="hidden lg:flex w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-2xl transition-all items-center justify-center gap-2"
            >
              <svg v-if="checkoutLoading" class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              <span v-else>🔒</span>
              {{ checkoutLoading ? 'Procesando…' : 'Pagar con Stripe' }}
            </button>
            <p class="hidden lg:flex text-center text-[11px] text-earth-400 items-center justify-center gap-1">
              <svg class="w-3.5 h-3.5 text-green-600" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
              Pago 100% seguro con tarjeta
            </p>
            <p class="hidden lg:block text-center text-[11px] text-earth-400 mt-1">
              💳 Meses sin intereses con tarjetas participantes. Consulta la disponibilidad al pagar.
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer fijo móvil: total + método + pagar (solo pantallas menores a lg) -->
    <div class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-earth-200 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <div class="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[11px] text-earth-400 truncate">{{ selectedQuote?.label || 'Envío Estándar' }}</p>
          <p class="text-base font-bold text-earth-900 leading-tight">${{ formatPrice(totalToPay) }}</p>
        </div>
        <button
          @click="handlePay"
          :disabled="!canPay || checkoutLoading"
          class="flex-shrink-0 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-2xl transition-all flex items-center gap-2"
        >
          <svg v-if="checkoutLoading" class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <span v-else>🔒</span>
          {{ checkoutLoading ? 'Procesando…' : 'Pagar' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ensureClientToken } from '~/stores/cart'

usePageSeo('/checkout', {
  title: 'Finalizar compra | PITAYA LAB',
  description: 'Elige tu método de envío y completa tu compra de forma segura.',
})

const cart = useCartStore()
const shippingCtx = useShippingContext()

const form = reactive({
  name: '',
  phone: '',
  email: '',
  postalCode: '',
  street: '',
  district: '',
  isGift: false,
  giftMessage: '',
})

const selectedMethod = ref('standard')
const selectedBranchId = ref('')
const checkoutLoading = ref(false)

// 📝 Sección 3 (nota y regalo) colapsada por defecto: mantiene el Resumen
// con el campo de cupón cerca en móvil.
const orderExtrasOpen = ref(false)

// True si el cliente ya dejó nota, dedicatoria o marcó el pedido como regalo:
// la línea colapsada lo señala para que no pase inadvertido.
const hasOrderExtras = computed(() =>
  !!String(cart.orderNote || '').trim()
  || !!String(form.giftMessage || '').trim()
  || form.isGift
)

const route = useRoute()

// 🎟️ Cupón aplicado (puede venir desde ?coupon= en la URL de recuperación)
const appliedCoupon = ref(null)
const couponChecking = ref(false)
const couponError = ref('')
const couponInput = ref('')

const discountAmount = computed(() => Number(appliedCoupon.value?.discount) || 0)

// Reglas de envío (fuente única: site_config.shipping vía useShipping).
const {
  pointPostFreeMin,
  pointPostFreeUnlocked,
  standardShippingCost: standardPrice,
} = useShipping()

// La cotización de Envía.com solo se usa para enriquecer el estimado de entrega.
const quote = ref(null)
const quoteLoading = ref(false)
const resolvedLocation = ref(null)

// Los 2 métodos de envío (la ETA y la tarifa de "Recoge cerca de ti" vienen de la cotización)
const pickupCheapest = computed(() => quote.value?.methods?.pickup?.cheapest || null)
const pickupCarrierName = computed(() => {
  const n = pickupCheapest.value?.carrierName || pickupCheapest.value?.carrier || ''
  return n ? n.replace(/^\w/, (c) => c.toUpperCase()) : 'la paquetería'
})

// Sucursales de recogida que devuelve el cotizador (hasta 2), y la elegida.
const pickupBranches = computed(() => quote.value?.methods?.pickup?.branches || [])
const selectedBranch = computed(() => {
  if (!selectedBranchId.value) return pickupBranches.value[0] || null
  return pickupBranches.value.find(b => b.id === selectedBranchId.value) || pickupBranches.value[0] || null
})

// Al cargar sucursales, preseleccionar la primera (la más barata).
watch(pickupBranches, (branches) => {
  if (branches.length && !selectedBranchId.value) selectedBranchId.value = branches[0].id
})

const shippingMethods = computed(() => [
  {
    key: 'standard',
    label: 'Envío a domicilio',
    typeText: 'Entrega a domicilio',
    price: standardPrice.value,
    available: true,
    deliveryEstimate: quote.value?.methods?.standard?.deliveryEstimate || '1-3 días hábiles',
    deliveryDate: quote.value?.methods?.standard?.deliveryDate || null,
  },
  {
    key: 'pickup',
    label: 'Recoge cerca de ti',
    typeText: 'Recoge en sucursal de paquetería',
    // Gratis desde point_post_free_min; debajo se cobra la tarifa ocurre de Envía.
    price: pointPostFreeUnlocked.value ? 0 : (selectedBranch.value?.price ?? pickupCheapest.value?.price ?? 0),
    // Disponibilidad según la cotización de Envía.com para el CP (si aún no
    // se cotiza, se muestra optimista y se confirma al escribir el CP).
    available: quote.value ? quote.value.methods?.pickup?.available !== false : true,
    deliveryEstimate: pickupCheapest.value?.deliveryEstimate || '1-5 días hábiles',
    deliveryDate: pickupCheapest.value?.deliveryDate || null,
  },
])

// Solo se muestran los métodos disponibles en el CP del cliente
const visibleMethods = computed(() => shippingMethods.value.filter(m => m.available !== false))

// True cuando ya cotizamos y "Recoge cerca de ti" no cubre el CP
const pickupUnavailable = computed(() => !!quote.value && quote.value.methods?.pickup?.available === false)

// Mensaje específico según el motivo (cobertura)
const pickupUnavailableMessage = computed(() => {
  const pk = quote.value?.methods?.pickup
  if (pk?.message) return pk.message
  return 'Recoge cerca de ti no está disponible para tu código postal; el envío se entregará a domicilio.'
})

const selectedQuote = computed(() => {
  return shippingMethods.value.find(m => m.key === selectedMethod.value) || null
})

const shippingPrice = computed(() => selectedQuote.value?.price || 0)

const totalToPay = computed(() => Math.max(0, cart.totalPrice + shippingPrice.value - discountAmount.value))

// 🎟️ Aplica un cupón (desde la URL o manual) validándolo en el servidor.
async function applyCoupon(code) {
  if (!code) return
  couponChecking.value = true
  couponError.value = ''
  try {
    const res = await $fetch(
      `/api/coupons/validate?code=${encodeURIComponent(code)}&subtotal=${cart.totalPrice}&shipping=${shippingPrice.value}&email=${encodeURIComponent(form.email || '')}`
    )
    if (res?.valid) {
      appliedCoupon.value = res
      couponError.value = ''
    } else {
      appliedCoupon.value = null
      couponError.value = res?.message || 'Cupón inválido'
    }
  } catch (e) {
    couponError.value = 'No se pudo validar el cupón'
  } finally {
    couponChecking.value = false
  }
}

// Re-validar el cupón cuando el cliente escribe su correo (para respetar el
// límite de usos por cliente). Sin esto, el descuento se mostraría antes de
// saber si ese correo ya agotó el cupón.
let emailRevalidateTimer = null
watch(() => form.email, () => {
  if (!appliedCoupon.value) return
  clearTimeout(emailRevalidateTimer)
  emailRevalidateTimer = setTimeout(() => {
    if (appliedCoupon.value) applyCoupon(appliedCoupon.value.code)
  }, 500)
})

function removeCoupon() {
  appliedCoupon.value = null
  couponError.value = ''
}

onMounted(() => {
  let code = Array.isArray(route.query.coupon) ? route.query.coupon[0] : route.query.coupon
  // Cupón guardado por el pop-up de bienvenida (10% primer pedido).
  if (!code) {
    try {
      code = localStorage.getItem('pitaya-coupon') || ''
    } catch {
      code = ''
    }
  }
  if (code) applyCoupon(String(code))
})

// Teléfono: normaliza a 10 dígitos (acepta prefijo +52 / 52)
function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.startsWith('52') && digits.length === 12) digits = digits.slice(2)
  return digits
}
const phoneValid = computed(() => normalizePhone(form.phone).length === 10)

// Email válido (misma regla que valida el servidor antes de Stripe).
const emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email || '').trim()))

// Calle y número son obligatorios para envío a domicilio (Estándar)
const streetRequired = computed(() => selectedMethod.value === 'standard')
const streetValid = computed(() => !streetRequired.value || form.street.trim().length > 2)

const canPay = computed(() => {
  return form.name.trim().length > 1
    && phoneValid.value
    && emailValid.value
    && form.postalCode.length === 5
    && streetValid.value
    && !checkoutLoading.value
})

// Cotizar en cuanto el CP tenga 5 dígitos (solo para el estimado de entrega)
let quoteTimer = null
watch(() => form.postalCode, (cp) => {
  if (quoteTimer) clearTimeout(quoteTimer)
  quote.value = null
  resolvedLocation.value = null
  selectedBranchId.value = ''
  if (cp.length !== 5) return
  quoteTimer = setTimeout(fetchQuote, 400)
})

async function fetchQuote() {
  const cp = form.postalCode
  if (cp.length !== 5) return
  quoteLoading.value = true
  try {
    const res = await $fetch('/api/shipping/quote', {
      method: 'POST',
      body: {
        postalCode: cp,
        name: form.name || 'Cliente',
        phone: form.phone || undefined,
        street: form.street || undefined,
        district: form.district || undefined,
        items: cart.items.map(i => ({
          name: i.name,
          quantity: i.quantity,
          price: i.price,
          weightKg: i.weightKg,
          lengthCm: i.lengthCm,
          widthCm: i.widthCm,
          heightCm: i.heightCm,
        })),
      },
    })
    quote.value = res
    resolvedLocation.value = res.destination || null
    selectedBranchId.value = ''
    // Si "Recoge cerca de ti" no cubre el CP, forzar Envío a domicilio
    if (res.methods?.pickup?.available === false && selectedMethod.value === 'pickup') {
      selectedMethod.value = 'standard'
    }
  } catch (e) {
    // No bloquea el checkout: se mantienen los estimados genéricos.
    quote.value = null
  } finally {
    quoteLoading.value = false
  }
}

// 📩 Captura del carrito abandonado apenas se escribe el email (watch + blur, con debounce).
// Comparte el upsert con /checkout/create vía client_token; handlePay espera a
// que termine cualquier captura en vuelo para evitar la carrera.
let captureTimer = null
let captureInFlight = null

function captureAbandoned() {
  const email = String(form.email || '').trim()
  if (!emailValid.value) return

  captureInFlight = $fetch('/api/checkout/capture', {
    method: 'POST',
    body: {
      token: ensureClientToken(),
      email,
      name: form.name || undefined,
      phone: form.phone || undefined,
      items: cart.getCheckoutItems(),
    },
  })
    .catch((e) => {
      console.warn('No se pudo capturar el carrito abandonado:', e?.message || e)
    })
    .finally(() => {
      captureInFlight = null
    })
}

function scheduleCapture() {
  const email = String(form.email || '').trim()
  if (!emailValid.value) return
  if (captureTimer) clearTimeout(captureTimer)
  captureTimer = setTimeout(() => {
    captureTimer = null
    captureAbandoned()
  }, 1500)
}

// Captura también mientras se escribe el email (no solo al salir del campo),
// para no perder el registro si el cliente cierra la pestaña sin hacer blur.
watch(() => form.email, () => scheduleCapture())

async function handlePay() {
  if (!canPay.value) return
  checkoutLoading.value = true
  try {
    // Evitar la carrera /capture ↔ /create: cancelar la captura pendiente y
    // esperar a que termine la que esté en vuelo antes de crear la sesión.
    if (captureTimer) {
      clearTimeout(captureTimer)
      captureTimer = null
    }
    if (captureInFlight) {
      await captureInFlight
    }

    const response = await $fetch('/api/checkout/create', {
      method: 'POST',
      body: {
        clientToken: ensureClientToken(),
        items: cart.getCheckoutItems(),
        shippingCost: shippingPrice.value,
        shippingLabel: selectedQuote.value?.label || 'Envío',
        shippingMethod: selectedMethod.value,
        shippingCarrier: selectedMethod.value === 'pickup' ? (selectedBranch.value?.carrier || pickupCheapest.value?.carrier || '') : '',
        shippingService: selectedMethod.value === 'pickup' ? (selectedBranch.value?.service || pickupCheapest.value?.service || '') : '',
        shippingBranchCode: selectedMethod.value === 'pickup' ? (selectedBranch.value?.branchCode || '') : '',
        shippingBranchName: selectedMethod.value === 'pickup' ? (selectedBranch.value?.name || '') : '',
        shippingBranchAddress: selectedMethod.value === 'pickup' ? (selectedBranch.value?.address || '') : '',
        customerEmail: form.email,
        couponCode: appliedCoupon.value?.code || null,
        orderNote: cart.orderNote || '',
        isGift: form.isGift,
        giftMessage: form.giftMessage || '',
        shippingAddress: {
          name: form.name,
          phone: form.phone,
          email: form.email,
          postalCode: form.postalCode,
          city: resolvedLocation.value?.city || '',
          state: resolvedLocation.value?.state || '',
          street: form.street || '',
          district: form.district || '',
        },
        successUrl: `${window.location.origin}/checkout/success`,
        cancelUrl: `${window.location.origin}/checkout/cancel`,
      },
    })
    if (response?.url) {
      // 📈 Google Ads - conversión "Inicio de pago" (begin_checkout).
      // Se dispara justo antes de redirigir a Stripe, solo cuando la sesión de
      // pago se creó correctamente. Valor = total a pagar en MXN.
      try {
        const gtag = window.gtag
        if (typeof gtag === 'function') {
          gtag('event', 'conversion', {
            send_to: 'AW-16871775485/q-ioCLDA2KEaEP25i-0-',
            value: Math.round(totalToPay.value * 100) / 100,
            currency: 'MXN',
            transport_type: 'beacon',
          })
        }
      } catch (e) {
        console.warn('Google Ads BeginCheckout conversion error:', e)
      }

      window.location.href = response.url
    } else if (response?.error) {
      throw new Error(response.error)
    }
  } catch (e) {
    const msg = e?.data?.message || e?.message || 'Ocurrió un error al procesar el pago.'
    alert(msg)
  } finally {
    checkoutLoading.value = false
  }
}

function formatPrice(price) {
  return Number(price).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  try {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
  } catch {
    return dateStr
  }
}

onMounted(() => {
  cart.init()

  // 📍 Prefill C.P. y método de envío desde el contexto validado en el carrito
  if (shippingCtx.postalCode.value) {
    form.postalCode = shippingCtx.postalCode.value
  }
  if (shippingCtx.hasPickupCoverage.value === true) {
    selectedMethod.value = 'pickup'
  }

  // 📊 Facebook Pixel - InitiateCheckout (content_ids = id del catálogo de Meta)
  trackFbEvent(
    'InitiateCheckout',
    {
      content_ids: cart.items.map(i => i.sku || i.id),
      num_items: cart.totalItems,
      value: Math.round(cart.totalPrice * 100) / 100,
      currency: 'MXN',
    },
    {
      email: form.email || undefined,
      phone: form.phone || undefined,
    }
  )
})
</script>
