<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/50 backdrop-blur-sm" @click="close"></div>

      <div class="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        <!-- Cabecera -->
        <div class="bg-gradient-to-br from-primary-600 to-primary-700 text-white px-6 py-6 text-center relative">
          <button
            @click="close"
            class="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white text-xl leading-none"
            aria-label="Cerrar"
          >×</button>
          <p class="text-xs font-semibold uppercase tracking-widest text-white/80">Bienvenida a PITAYA LAB</p>
          <p class="text-4xl font-serif font-bold mt-1">10% OFF</p>
          <p class="text-sm text-white/90 mt-1">en tu primer pedido</p>
        </div>

        <div class="px-6 py-5 space-y-4">
          <!-- Código visible (necesario para la verificación de Google Promotions) -->
          <div class="rounded-2xl border-2 border-dashed border-primary-300 bg-primary-50 px-4 py-3 text-center">
            <p class="text-[11px] uppercase tracking-wider text-earth-500">Tu código</p>
            <div class="flex items-center justify-center gap-2 mt-1">
              <span class="font-mono text-2xl font-bold tracking-widest text-primary-700">{{ code }}</span>
              <button
                @click="copyCode"
                class="text-xs font-semibold text-primary-600 hover:text-primary-800 underline"
              >
                {{ copied ? '✓ Copiado' : 'Copiar' }}
              </button>
            </div>
          </div>

          <!-- Email opcional -->
          <form @submit.prevent="subscribe" class="space-y-2">
            <p class="text-sm text-earth-600">Te enviamos el código a tu correo para que no lo pierdas:</p>
            <div class="flex gap-2">
              <input
                v-model="email"
                type="email"
                placeholder="tu@correo.com"
                class="flex-1 px-4 py-2.5 rounded-xl border border-earth-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm"
              />
              <button
                type="submit"
                :disabled="subscribing"
                class="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold"
              >
                {{ subscribing ? '…' : 'Enviar' }}
              </button>
            </div>
            <p v-if="subscribeMsg" class="text-xs" :class="subscribeError ? 'text-red-600' : 'text-green-700'">
              {{ subscribeMsg }}
            </p>
          </form>

          <!-- CTA -->
          <button
            @click="applyPromo"
            class="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3.5 rounded-2xl transition-all"
          >
            Usar mi 10% ahora
          </button>
          <button @click="close" class="w-full text-sm text-earth-400 hover:text-earth-600 py-1">No, gracias</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
const config = useRuntimeConfig()
const code = computed(() => String(config.public.welcomeCouponCode || 'BIENVENIDO10').trim().toUpperCase())

const SEEN_KEY = 'pitaya-promo-seen'
const COUPON_KEY = 'pitaya-coupon'
const SHOW_DELAY_MS = 4000
const DAYS = 7

const visible = ref(false)
const copied = ref(false)
const email = ref('')
const subscribing = ref(false)
const subscribeMsg = ref('')
const subscribeError = ref(false)

onMounted(() => {
  if (shouldShow()) {
    setTimeout(() => {
      visible.value = true
      markSeen()
    }, SHOW_DELAY_MS)
  }
})

function shouldShow() {
  try {
    const seen = localStorage.getItem(SEEN_KEY)
    if (!seen) return true
    const then = Number(seen) || 0
    return Date.now() - then > DAYS * 24 * 60 * 60 * 1000
  } catch {
    return true
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now()))
  } catch {
    // localStorage no disponible: no pasa nada.
  }
}

function close() {
  visible.value = false
}

function copyCode() {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code.value).then(() => {
      copied.value = true
      setTimeout(() => (copied.value = false), 2000)
    }).catch(() => {})
  }
}

function hasCartItems() {
  try {
    const saved = localStorage.getItem('pitaya-cart')
    return saved ? (JSON.parse(saved) || []).length > 0 : false
  } catch {
    return false
  }
}

function applyPromo() {
  try {
    localStorage.setItem(COUPON_KEY, code.value)
  } catch {
    // sin localStorage: el ?coupon= de la URL igual lo aplica.
  }
  navigateTo(hasCartItems() ? `/checkout?coupon=${encodeURIComponent(code.value)}` : '/catalog')
}

async function subscribe() {
  const value = String(email.value || '').trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    subscribeError.value = true
    subscribeMsg.value = 'Ingresa un correo válido'
    return
  }
  subscribing.value = true
  subscribeError.value = false
  subscribeMsg.value = ''
  try {
    await $fetch('/api/promotions/welcome', { method: 'POST', body: { email: value } })
    subscribeMsg.value = '¡Listo! Te enviamos el código a tu correo.'
    email.value = ''
  } catch (e) {
    subscribeError.value = true
    subscribeMsg.value = e?.data?.message || 'No se pudo guardar tu correo'
  } finally {
    subscribing.value = false
  }
}
</script>
