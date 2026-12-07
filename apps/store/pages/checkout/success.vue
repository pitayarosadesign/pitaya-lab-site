<template>
  <div class="min-h-screen flex items-center justify-center bg-gradient-to-b from-green-50 to-white px-4 py-20">
    <div class="max-w-lg mx-auto text-center">
      <div class="w-20 h-20 mx-auto mb-6 bg-green-100 rounded-full flex items-center justify-center">
        <svg class="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
        </svg>
      </div>
      <h1 class="text-3xl font-serif font-bold text-earth-900 mb-3">
        ¡Pedido confirmado! 🎉
      </h1>

      <!-- Número de pedido -->
      <div class="inline-block bg-primary-50 border border-primary-200 rounded-xl px-6 py-3 mb-6">
        <p class="text-xs text-primary-600 font-medium uppercase tracking-wider">Número de pedido</p>
        <p class="text-2xl font-bold text-primary-800 font-mono">{{ orderNumber }}</p>
      </div>

      <p class="text-lg text-earth-600 mb-6">
        Gracias por tu compra. Te hemos enviado un correo con los detalles de tu pedido.<br>
        <span class="text-sm text-earth-400">Te notificaremos cuando sea enviado con el número de guía para seguimiento.</span>
      </p>

      <!-- 🚚 Fecha estimada confirmatoria -->
      <div
        v-if="successDeadline"
        class="inline-flex items-center gap-3 text-left bg-primary-50 border border-primary-200 text-primary-800 rounded-xl px-5 py-3 mb-6"
      >
        <span class="text-xl leading-none">🚚</span>
        <p class="text-sm leading-snug">
          <span class="font-bold">Recibes tu pedido antes del {{ successDeadline }}.</span><br>
          <span class="text-[11px] text-primary-600">Una vez despachado te enviaremos tu número de guía.</span>
        </p>
      </div>

      <!-- 🚚 Detalle de entrega -->
      <div v-if="shippingMethod" class="bg-white rounded-2xl border border-earth-100 p-6 mb-6 text-left shadow-sm">
        <h2 class="text-sm font-semibold text-earth-700 mb-2">🚚 Tu entrega</h2>
        <p class="text-sm text-earth-600 font-medium">{{ shippingMethod }}</p>
        <p v-if="pickupCarrier" class="text-sm text-earth-600 mt-1">📍 Recoge cerca de ti · {{ pickupCarrier }}</p>
      </div>

      <!-- 🎁 Nota / dedicatoria -->
      <div v-if="orderNotes" class="bg-amber-50 border border-amber-100 rounded-2xl p-6 mb-8 text-left">
        <h2 class="text-sm font-semibold text-earth-700 mb-2">🎁 Tu nota / dedicatoria</h2>
        <p class="text-sm text-earth-700 whitespace-pre-line">{{ orderNotes }}</p>
      </div>

      <div class="bg-white rounded-2xl border border-earth-100 p-6 mb-8 shadow-sm">
        <h2 class="text-sm font-semibold text-earth-700 mb-3">¿Qué sigue?</h2>
        <ul class="text-sm text-earth-500 space-y-2 text-left">
          <li class="flex items-start gap-3">
            <span class="text-green-500 font-bold">1.</span>
            Recibirás un correo de confirmación en unos minutos
          </li>
          <li class="flex items-start gap-3">
            <span class="text-green-500 font-bold">2.</span>
            Preparamos tu pedido con mucho cuidado (1-2 días hábiles)
          </li>
          <li class="flex items-start gap-3">
            <span class="text-green-500 font-bold">3.</span>
            Te enviaremos el número de rastreo cuando sea despachado
          </li>
          <li class="flex items-start gap-3">
            <span class="text-green-500 font-bold">4.</span>
            ¡Disfruta tus productos PITAYA LAB! ✨
          </li>
        </ul>
      </div>

      <!-- 💬 Continuar personalización / dudas -->
      <div class="bg-green-50 border border-green-100 rounded-2xl p-6 mb-8 text-left">
        <h2 class="text-sm font-semibold text-earth-700 mb-2">💬 ¿Tu pedido incluye personalización?</h2>
        <p class="text-sm text-earth-600 mb-3">
          Continúa por WhatsApp con tu número de pedido para finalizar tipografía, color y diseño. También resolvemos cualquier duda.
        </p>
        <a
          :href="personalizationWhatsappLink"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-5 rounded-xl transition-all active:scale-95"
        >
          Continuar por WhatsApp
        </a>
      </div>

      <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
        <NuxtLink
          to="/catalog"
          class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-8 py-3 rounded-full text-sm font-semibold transition-all"
        >
          Seguir comprando
        </NuxtLink>
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-2 text-earth-600 hover:text-earth-800 px-8 py-3 rounded-full text-sm font-semibold transition-all"
        >
          Volver al inicio
        </NuxtLink>
      </div>

      <!-- Contacto -->
      <div class="mt-10 pt-6 border-t border-earth-100">
        <p class="text-xs text-earth-400">
          ¿Tienes dudas sobre tu pedido?
          <NuxtLink to="/contact" class="text-primary-600 hover:text-primary-700 underline">
            Contáctanos a través de nuestro buzón de mensajes
          </NuxtLink>
          y te responderemos en menos de 24 horas.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
const cart = useCartStore()
const route = useRoute()

// Obtener número de orden de la URL (session_id)
const orderNumber = ref('PIT-XXXX')
const customerEmail = ref('')
// 🚚 Fecha estimada de entrega mostrada en la confirmación (asume en stock)
const successDeadline = ref('')
// 🚚 Método de entrega, paquetería de recogida y nota/dedicatoria
const shippingMethod = ref('')
const pickupCarrier = ref('')
const orderNotes = ref('')

// 💬 Enlace de WhatsApp para continuar personalización / soporte del pedido
const personalizationWhatsappLink = computed(() => {
  const order = orderNumber.value && orderNumber.value !== 'PIT-XXXX' ? orderNumber.value : ''
  return whatsappLinkWithMessage(
    order
      ? `Hola 👋, mi pedido es ${order}. Quiero continuar con la personalización (tipografía, color y diseño).`
      : 'Hola 👋, quiero continuar con la personalización de mi pedido.'
  )
})

onMounted(async () => {
  // Leer el carrito antes de limpiarlo (para el evento Purchase)
  cart.init()
  const purchaseValue = Math.round(cart.totalPrice * 100) / 100
  const purchaseContentIds = cart.items.map(i => i.sku || i.id)

  // Limpiar carrito
  cart.clearCart()

  // 🚚 Calcular la fecha estimada reafirmante (en stock → envío + 2-5 días hábiles)
  try {
    const est = estimateDelivery({ isBackorder: false })
    successDeadline.value = formatDeliveryDeadline(est)
  } catch (e) {
    successDeadline.value = ''
  }

  // Stripe puede pasar session_id como query param o como hash fragment
  let sessionId = route.query.session_id

  // También podemos recibir el orderNumber directo en la URL
  const orderFromUrl = route.query.order

  // Si no está en query, revisar el hash de la URL
  if (!sessionId && typeof window !== 'undefined') {
    const hash = window.location.hash
    if (hash) {
      const params = new URLSearchParams(hash.replace('#', ''))
      sessionId = params.get('session_id') || ''
    }
  }

  // Si tenemos orderNumber directo, usarlo inmediatamente
  if (orderFromUrl) {
    orderNumber.value = orderFromUrl
  }

  let purchaseEmail = ''
  let purchasePhone = ''

  if (sessionId) {
    try {
      const { data } = await $fetch(`/api/checkout/session?session_id=${sessionId}`)
      if (data?.orderNumber) {
        orderNumber.value = data.orderNumber
      }
      if (data?.customerEmail) {
        customerEmail.value = data.customerEmail
        purchaseEmail = data.customerEmail
      }
      if (data?.shippingAddress?.phone) {
        purchasePhone = data.shippingAddress.phone
      }
      if (data?.shippingMethod) {
        shippingMethod.value = data.shippingMethod
      }
      if (data?.shippingAddress?.shipping_carrier || data?.shippingAddress?.shipping_branch_name) {
        const carrier = (data.shippingAddress.shipping_carrier || '').replace(/^\w/, (c) => c.toUpperCase())
        const branch = data.shippingAddress.shipping_branch_name || ''
        pickupCarrier.value = [branch, carrier].filter(Boolean).join(' · ')
      }
      if (data?.notes) {
        orderNotes.value = data.notes
      }
    } catch (e) {
      console.warn('No se pudo obtener el número de orden')
    }
  }

  // 📊 Facebook Pixel - Purchase (con em/ph para mejor coincidencia)
  trackFbEvent(
    'Purchase',
    {
      content_ids: purchaseContentIds,
      content_type: 'product',
      value: purchaseValue,
      currency: 'MXN',
    },
    {
      email: purchaseEmail || undefined,
      phone: purchasePhone || undefined,
    }
  )

  // ⭐ Google Customer Reviews - Cargar widget de encuesta
  loadGoogleCustomerReviews()
})

// ⭐ Google Customer Reviews
const MERCHANT_ID = '5536205947'

function loadGoogleCustomerReviews() {
  if (typeof window === 'undefined') return

  // Calcular fecha estimada de entrega (5 días hábiles desde hoy)
  const estimatedDate = new Date()
  estimatedDate.setDate(estimatedDate.getDate() + 5)
  const estimatedDeliveryDate = estimatedDate.toISOString().split('T')[0]

  // Definir renderOptIn global
  window.renderOptIn = function() {
    window.gapi.load('surveyoptin', function() {
      window.gapi.surveyoptin.render({
        "merchant_id": MERCHANT_ID,
        "order_id": orderNumber.value,
        "email": customerEmail.value,
        "delivery_country": "MX",
        "estimated_delivery_date": estimatedDeliveryDate,
        "opt_in_style": "CENTER_DIALOG"
      })
    })
  }

  // Cargar el script de Google
  const script = document.createElement('script')
  script.src = 'https://apis.google.com/js/platform.js?onload=renderOptIn'
  script.async = true
  script.defer = true
  document.head.appendChild(script)
}

useSeoMeta({
  title: 'Compra Exitosa | PITAYA LAB',
  description: 'Gracias por tu compra en PITAYA LAB. Recibirás la confirmación por correo.',
  robots: 'noindex, nofollow',
})
</script>

