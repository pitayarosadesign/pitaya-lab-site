<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4">
      <div class="absolute inset-0 bg-earth-950/40 backdrop-blur-sm" @click="close"></div>

      <div class="relative w-full max-w-md bg-[#FAF7F2] rounded-2xl shadow-2xl overflow-hidden ring-1 ring-earth-200/70">
        <!-- Cierre X discreto y accesible en móvil (área táctil 44px) -->
        <button
          @click="close"
          class="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full text-earth-500 transition hover:bg-earth-200/50 hover:text-earth-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-earth-400"
          aria-label="Cerrar"
        >
          <span class="text-2xl leading-none" aria-hidden="true">×</span>
        </button>

        <!-- PASO 1 · Capturar correo (aún sin mostrar el código) -->
        <div v-if="step === 1" class="px-7 pt-11 pb-8">
          <p class="text-center text-[11px] font-semibold uppercase tracking-[0.25em] text-earth-500">
            Bienvenida a Pitaya Lab
          </p>

          <h2 class="mt-5 text-center font-serif text-[2.1rem] leading-[1.15] text-earth-900">
            10% OFF
            <span class="mt-1 block text-[1.15rem] font-normal tracking-wide text-earth-600">
              en tu primera compra
            </span>
          </h2>

          <p class="mx-auto mt-4 max-w-[19rem] text-center text-sm leading-relaxed text-earth-600">
            Ingresa tu correo y te revelamos tu código exclusivo.
          </p>

          <form @submit.prevent="submitEmail" class="mt-7 space-y-3">
            <input
              v-model="name"
              type="text"
              autocomplete="given-name"
              placeholder="Tu nombre"
              class="w-full rounded-xl border border-earth-200 bg-white px-4 py-3 text-sm text-earth-900 placeholder:text-earth-400 outline-none transition focus:border-primary-900 focus:ring-2 focus:ring-primary-900/15"
              :disabled="submitting"
            />
            <input
              v-model="email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="tu@correo.com"
              class="w-full rounded-xl border border-earth-200 bg-white px-4 py-3 text-sm text-earth-900 placeholder:text-earth-400 outline-none transition focus:border-primary-900 focus:ring-2 focus:ring-primary-900/15"
              :disabled="submitting"
            />
            <button
              type="submit"
              :disabled="submitting"
              class="w-full rounded-xl bg-primary-900 py-3.5 text-sm font-medium tracking-wide text-white transition hover:bg-primary-800 disabled:opacity-60"
            >
              {{ submitting ? 'Un momento…' : 'Obtener mi 10% OFF' }}
            </button>
          </form>

          <p v-if="message" class="mt-3 text-center text-xs" :class="error ? 'text-red-600' : 'text-earth-600'">
            {{ message }}
          </p>

          <button
            @click="close"
            class="mx-auto mt-5 block text-xs text-earth-400 transition hover:text-earth-600"
          >
            No, gracias
          </button>
        </div>

        <!-- PASO 2 · Revelar código tras guardar el correo -->
        <div v-else class="px-7 pt-11 pb-8">
          <p class="text-center text-[11px] font-semibold uppercase tracking-[0.25em] text-earth-500">
            Tu regalo de bienvenida
          </p>

          <h2 class="mt-5 text-center font-serif text-[1.8rem] leading-tight text-earth-900">
            ¡Tu código está listo!
          </h2>

          <div class="mt-6 rounded-2xl border border-dashed border-earth-300 bg-white/70 px-4 py-6 text-center">
            <p class="text-[11px] uppercase tracking-[0.2em] text-earth-500">Tu código</p>
            <p class="mt-2 font-mono text-2xl font-semibold tracking-[0.18em] text-primary-900">
              {{ code }}
            </p>
            <button
              @click="copyCode"
              class="mt-3 text-xs font-medium text-earth-600 underline underline-offset-4 transition hover:text-primary-900"
            >
              {{ copied ? '✓ Copiado' : 'Copiar' }}
            </button>
            <p class="mt-3 text-[11px] text-earth-400">Válido en tu primera compra.</p>
          </div>

          <button
            @click="close"
            class="mt-7 w-full rounded-xl bg-primary-900 py-3.5 text-sm font-medium tracking-wide text-white transition hover:bg-primary-800"
          >
            Seguir comprando
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
const config = useRuntimeConfig()
const { visible, shouldShow, markSeen, closePromoPopup } = usePromoPopup()
const code = computed(() => String(config.public.welcomeCouponCode || 'BIENVENIDO10').trim().toUpperCase())

const COUPON_KEY = 'pitaya-coupon'
const SHOW_DELAY_MS = 4000

const step = ref(1)
const copied = ref(false)
const name = ref('')
const email = ref('')
const submitting = ref(false)
const message = ref('')
const error = ref(false)

onMounted(() => {
  if (!shouldShow()) return
  // Auto-apertura: si el pop-up ya se abrió manualmente (p. ej. desde la cinta
  // promocional) o ya no corresponde mostrarlo, no lo reabrimos.
  setTimeout(() => {
    if (visible.value || !shouldShow()) return
    visible.value = true
    markSeen()
  }, SHOW_DELAY_MS)
})

function close() {
  closePromoPopup()
}

function copyCode() {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code.value).then(() => {
      copied.value = true
      setTimeout(() => (copied.value = false), 2000)
    }).catch(() => {})
  }
}

async function submitEmail() {
  const value = String(email.value || '').trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    error.value = true
    message.value = 'Ingresa un correo válido'
    return
  }
  submitting.value = true
  error.value = false
  message.value = ''
  try {
    await $fetch('/api/promotions/welcome', {
      method: 'POST',
      body: { email: value, name: String(name.value || '').trim() },
    })
    // Guarda el cupón para que el checkout lo auto-aplique en onMounted.
    try {
      localStorage.setItem(COUPON_KEY, code.value)
    } catch {
      // sin localStorage: el código igual se muestra en pantalla.
    }
    step.value = 2
  } catch (e) {
    error.value = true
    message.value = e?.data?.message || 'No se pudo guardar tu correo'
  } finally {
    submitting.value = false
  }
}
</script>
