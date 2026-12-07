ue <template>
  <div v-if="order">
    <!-- Breadcrumb -->
    <div class="flex items-center gap-2 text-sm text-gray-500 mb-6">
      <NuxtLink to="/orders" class="hover:text-primary-600">Órdenes</NuxtLink>
      <span>/</span>
      <span class="text-gray-900 font-medium">{{ order.order_number }}</span>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Columna principal -->
      <div class="lg:col-span-2 space-y-6">
        <!-- Info de la orden -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 class="text-lg font-bold text-gray-900 mb-4">Información del pedido</h2>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wider">Número de pedido</p>
              <p class="text-sm font-mono font-semibold text-gray-900 mt-1">{{ order.order_number }}</p>
            </div>
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</p>
              <p class="text-sm text-gray-900 mt-1">{{ formatDate(order.created_at) }}</p>
            </div>
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</p>
              <p class="mt-1">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  :class="statusBadge(order.status)">
                  {{ statusLabel(order.status) }}
                </span>
              </p>
            </div>
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wider">Pago</p>
              <p class="mt-1">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  :class="paymentBadge(order.payment_status)">
                  {{ paymentLabel(order.payment_status) }}
                </span>
              </p>
            </div>
          </div>

          <div v-if="isPickup" class="mt-4 bg-fuchsia-50 border border-fuchsia-200 rounded-xl px-4 py-3">
            <p class="inline-flex items-center gap-1 text-xs font-bold text-fuchsia-700 uppercase tracking-wider">
              📍 RECOGE CERCA DE TI
            </p>
            <p class="text-sm text-gray-800 mt-1">{{ pickupDetail }}</p>
          </div>
        </div>

        <!-- Productos -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 class="text-lg font-bold text-gray-900 mb-4">Productos</h2>
          <table class="w-full">
            <thead>
              <tr class="border-b border-gray-100">
                <th class="text-left pb-3 text-xs font-semibold text-gray-500 uppercase">Producto</th>
                <th class="text-center pb-3 text-xs font-semibold text-gray-500 uppercase">Cant.</th>
                <th class="text-right pb-3 text-xs font-semibold text-gray-500 uppercase">Precio</th>
                <th class="text-right pb-3 text-xs font-semibold text-gray-500 uppercase">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, i) in orderItems" :key="i" class="border-b border-gray-50">
                <td class="py-3 text-sm text-gray-900">{{ item.name }}</td>
                <td class="py-3 text-sm text-center text-gray-600">{{ item.quantity }}</td>
                <td class="py-3 text-sm text-right text-gray-600">${{ formatPrice((item.price || 0) / 100) }}</td>
                <td class="py-3 text-sm text-right font-semibold text-gray-900">${{ formatPrice(((item.price || 0) / 100) * item.quantity) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" class="pt-3 text-sm text-gray-500 text-right">Subtotal</td>
                <td class="pt-3 text-sm font-semibold text-gray-900 text-right">${{ formatPrice(order.subtotal) }}</td>
              </tr>
              <tr v-if="order.shipping_cost">
                <td colspan="3" class="text-sm text-gray-500 text-right">Envío</td>
                <td class="text-sm font-semibold text-gray-900 text-right">${{ formatPrice(order.shipping_cost) }}</td>
              </tr>
              <tr>
                <td colspan="3" class="text-sm font-bold text-gray-900 text-right pt-2 border-t border-gray-200">Total</td>
                <td class="text-sm font-bold text-gray-900 text-right pt-2 border-t border-gray-200">${{ formatPrice(order.total) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- Columna lateral -->
      <div class="space-y-6">
        <!-- Cliente -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-3">👤 Cliente</h3>
          <p class="text-sm font-medium text-gray-900">{{ order.customer_name || '—' }}</p>
          <p class="text-sm text-gray-500">{{ order.customer_email }}</p>
          <p v-if="order.customer_phone" class="text-sm text-gray-500">{{ order.customer_phone }}</p>
          <button
            v-if="customerPhoneDigits"
            type="button"
            @click="openWhatsappReview"
            class="mt-3 w-full bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 rounded-lg transition-colors"
          >
            💬 Enviar reseña por WhatsApp
          </button>
        </div>

        <!-- 📝 Nota del cliente (aplica a CUALQUIER orden: retail y B2B) -->
        <div v-if="order.notes" class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-2">📝 Nota del cliente</h3>
          <p class="text-sm text-gray-800 whitespace-pre-line bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">{{ order.notes }}</p>
        </div>

        <!-- Info B2B / Evento -->
        <div v-if="isB2B" class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-3">
            {{ order.order_type === 'event' ? '💍 Pedido de Recuerdos' : '📦 Pedido de Mayoreo B2B' }}
          </h3>
          <div class="space-y-3 text-sm">
            <div>
              <p class="text-xs text-gray-500 uppercase font-medium">Tipo de pedido</p>
              <p class="text-gray-900 font-medium mt-0.5">{{ orderTypeLabel(order.order_type) }}</p>
            </div>
            <div v-if="order.order_type === 'event' && order.event_date">
              <p class="text-xs text-gray-500 uppercase font-medium">Fecha del evento</p>
              <p class="text-gray-900 font-medium mt-0.5">{{ formatDate(order.event_date).split(',')[0] }}</p>
            </div>
            <div v-if="order.order_type === 'event' && order.custom_design_url">
              <p class="text-xs text-gray-500 uppercase font-medium">Diseño / etiqueta</p>
              <p class="text-gray-900 font-medium mt-0.5">{{ order.custom_design_url }}</p>
            </div>
            <div v-if="order.order_type === 'event' && order.lead_time_days">
              <p class="text-xs text-gray-500 uppercase font-medium">Tiempo de fabricación</p>
              <p class="text-gray-900 font-medium mt-0.5">Hasta {{ order.lead_time_days }} días hábiles</p>
            </div>
            <div v-if="order.b2b_discount_percent > 0">
              <p class="text-xs text-gray-500 uppercase font-medium">Descuento B2B aplicado</p>
              <p class="text-green-700 font-bold mt-0.5">−{{ order.b2b_discount_percent }}%</p>
            </div>
          </div>
        </div>

        <!-- Notas internas (cualquier orden) -->
        <div v-if="order.admin_notes" class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-2">🗒️ Notas internas</h3>
          <p class="text-gray-700 mt-0.5">{{ order.admin_notes }}</p>
        </div>

        <!-- Pago y almacén (ventas manuales) -->
        <div v-if="order.payment_method || order.warehouse_id !== 'almacen_central' || order.sales_channel !== 'tienda_online'" class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-3">💳 Pago y almacén</h3>
          <div class="space-y-2 text-sm">
            <div class="flex items-center justify-between">
              <span class="text-gray-500">Estado</span>
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium" :class="paymentBadge(order.payment_status)">
                {{ paymentLabel(order.payment_status) }}
              </span>
            </div>
            <div v-if="order.payment_method" class="flex items-center justify-between">
              <span class="text-gray-500">Método</span>
              <span class="font-medium text-gray-900">{{ paymentMethodLabel(order.payment_method) }}</span>
            </div>
            <div v-if="order.payment_reference" class="flex items-center justify-between">
              <span class="text-gray-500">Referencia</span>
              <span class="font-mono text-gray-900">{{ order.payment_reference }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-gray-500">Almacén</span>
              <span class="font-medium text-gray-900">{{ warehouseLabel(order.warehouse_id) }}</span>
            </div>
            <div v-if="order.envia_fulfillment_order_id" class="flex items-center justify-between">
              <span class="text-gray-500">Envía Fulfillment</span>
              <span class="font-mono text-gray-900">#{{ order.envia_fulfillment_order_id }}</span>
            </div>
          </div>

          <button
            v-if="order.payment_status !== 'paid'"
            type="button"
            @click="markAsPaid"
            :disabled="changingStatus"
            class="mt-4 w-full bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {{ changingStatus ? 'Guardando...' : '✓ Marcar pago como Pagado' }}
          </button>
        </div>

        <!-- Dirección de envío -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-3">🚚 Dirección de envío</h3>
          <template v-if="shippingAddress">
            <p class="text-sm text-gray-600">
              <strong>{{ shippingAddress.name }}</strong><template v-if="shippingAddress.phone"> · {{ shippingAddress.phone }}</template><br>
              {{ shippingAddress.line1 }}<br>
              <template v-if="shippingAddress.line2">{{ shippingAddress.line2 }}<br></template>
              <template v-if="shippingAddress.neighborhood">{{ shippingAddress.neighborhood }}<br></template>
              {{ shippingAddress.city }}, {{ shippingAddress.state }}<br>
              CP: {{ shippingAddress.postal_code }}
            </p>

            <p v-if="shippingAddress.cp_validation?.valid" class="text-xs text-green-600 mt-2">
              ✓ CP {{ shippingAddress.cp_validation.cp }} validado · {{ shippingAddress.cp_validation.state }}
            </p>
            <p v-else-if="shippingAddress.cp_validation?.state_mismatch" class="text-xs text-amber-600 mt-2">
              ⚠️ El CP {{ shippingAddress.cp_validation.cp }} pertenece a {{ shippingAddress.cp_validation.state }}, no a {{ shippingAddress.cp_validation.selected_state }}
            </p>
            <p v-else-if="shippingAddress.cp_validation?.invalid" class="text-xs text-red-600 mt-2 font-semibold">
              ⚠️ Código postal no válido en México. Confirma con el cliente.
            </p>
          </template>
          <p v-else class="text-sm text-gray-400">Sin dirección registrada</p>
        </div>

        <!-- Guía de rastreo -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-3">📦 Guía de rastreo</h3>
          
          <div v-if="order.tracking_number" class="mb-4">
            <p class="text-xs text-gray-500 uppercase font-medium">Paquetería</p>
            <p class="text-sm font-medium text-gray-900">{{ order.shipping_carrier || '—' }}</p>
            <p class="text-xs text-gray-500 uppercase font-medium mt-2">Número de guía</p>
            <p class="text-sm font-mono font-medium text-primary-600">{{ order.tracking_number }}</p>
          </div>

          <form @submit.prevent="submitTracking" class="space-y-3">
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Paquetería</label>
              <select
                v-model="trackingForm.carrier"
                class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
              >
                <option value="">Seleccionar</option>
                <option value="PaqueteExpress">PaqueteExpress</option>
                <option value="Estafeta">Estafeta</option>
                <option value="FedEx">FedEx</option>
                <option value="DHL">DHL</option>
                <option value="RedPack">RedPack</option>
                <option value="OTRA">Otra</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Número de guía</label>
              <input
                v-model="trackingForm.trackingNumber"
                type="text"
                placeholder="Ej: 1234567890"
                class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">
                Enlace de rastreo <span class="text-gray-400">(opcional)</span>
              </label>
              <input
                v-model="trackingForm.trackingUrl"
                type="url"
                placeholder="https://... (si no se llena, se genera automáticamente según la paquetería)"
                class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
              />
            </div>
            <div v-if="order.tracking_number">
              <button
                type="button"
                @click="sendTrackingNotification"
                :disabled="sendingNotification"
                class="w-full bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
              >
                {{ sendingNotification ? 'Enviando...' : '📧 Notificar al cliente' }}
              </button>
            </div>
            <button
              type="submit"
              :disabled="savingTracking"
              class="w-full bg-gray-900 hover:bg-gray-800 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {{ savingTracking ? 'Guardando...' : order.tracking_number ? 'Actualizar guía' : 'Guardar guía' }}
            </button>
          </form>
        </div>

        <!-- Cambiar estado -->
        <div class="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 class="text-sm font-bold text-gray-900 mb-3">🔄 Cambiar estado</h3>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="st in availableStatuses"
              :key="st.value"
              @click="changeStatus(st.value)"
              :disabled="order.status === st.value || changingStatus"
              class="px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              :class="order.status === st.value ? 'bg-primary-50 border-primary-200 text-primary-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'"
            >
              {{ st.label }}
            </button>
          </div>

          <!-- Botón de notificar entrega (solo cuando está entregada) -->
          <button
            v-if="order.status === 'delivered'"
            type="button"
            @click="sendDeliveredNotification"
            :disabled="sendingDelivered"
            class="mt-4 w-full bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <span v-if="sendingDelivered" class="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
            {{ sendingDelivered ? 'Enviando...' : '🎉 📧 Notificar entrega + reseña' }}
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Loading -->
  <div v-else-if="loading" class="text-center py-20">
    <div class="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
    <p class="text-gray-500">Cargando orden...</p>
  </div>
</template>

<script setup>
const route = useRoute()

const loading = ref(true)
const savingTracking = ref(false)
const changingStatus = ref(false)
const sendingNotification = ref(false)
const sendingDelivered = ref(false)
const order = ref(null)

const trackingForm = reactive({
  carrier: '',
  trackingNumber: '',
  trackingUrl: '',
})

const availableStatuses = [
  { value: 'pending', label: '⏳ Pendiente' },
  { value: 'confirmed', label: '✅ Confirmada' },
  { value: 'shipped', label: '📦 Enviada' },
  { value: 'delivered', label: '🎉 Entregada' },
  { value: 'cancelled', label: '❌ Cancelada' },
]

const orderItems = computed(() => {
  if (!order.value?.items) return []
  if (typeof order.value.items === 'string') return JSON.parse(order.value.items)
  return order.value.items
})

const shippingAddress = computed(() => {
  const raw = order.value?.shipping_address
  if (!raw) return null

  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }

  // Stripe guarda el domicilio anidado en `address`; las ventas manuales usan
  // claves planas camelCase (postalCode, street, district).
  const addr = data.address || data
  return {
    name: data.name || addr.name || '',
    phone: data.phone || addr.phone || '',
    line1: addr.line1 || addr.street || '',
    line2: addr.line2 || '',
    city: addr.city || data.city || '',
    state: addr.state || data.state || '',
    postal_code: addr.postal_code || data.postal_code || data.postalCode || '',
    neighborhood: data.neighborhood || addr.neighborhood || data.district || '',
    cp_validation: data.cp_validation || data.geocoded || null,
  }
})

const isB2B = computed(() =>
  order.value?.order_type === 'wholesale' || order.value?.order_type === 'event'
)

const pickupDetail = computed(() => {
  const raw = order.value?.shipping_address
  if (!raw) return ''
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return '' }
  }
  const carrier = data.shipping_carrier || data.pickup_branch || ''
  const carrierService = [carrier, data.shipping_service].filter(Boolean).join(' · ')
  return [
    carrierService,
    data.shipping_branch_name,
    data.shipping_branch_address,
  ].filter(Boolean).join(' · ')
})

const isPickup = computed(() => {
  const raw = order.value?.shipping_address
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { data = raw }
  }
  return !!data?.shipping_carrier || !!data?.pickup_branch || /punto\s?post|recoge/i.test(order.value?.shipping_method || '')
})

const storeUrlForLinks = useRuntimeConfig().public.storeUrl || 'https://www.pitayalab.com.mx'

// Normaliza el teléfono del cliente a formato internacional para wa.me
const customerPhoneDigits = computed(() => {
  const raw = order.value?.customer_phone || ''
  let digits = String(raw).replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('52') && digits.length >= 12) return digits
  if (digits.length === 10) digits = '52' + digits
  return digits
})

// Enlaces de reseña por producto (usando los nombres de los items del pedido)
const whatsappReviewLinks = computed(() => {
  const base = storeUrlForLinks.replace(/\/+$/, '')
  const names = orderItems.value
    .map(i => (i?.name || '').trim())
    .filter(Boolean)
    .filter((n, i, arr) => arr.indexOf(n) === i)
  return names.map(n => `${base}/resena?producto=${encodeURIComponent(n)}`)
})

function openWhatsappReview() {
  const phone = customerPhoneDigits.value
  if (!phone) {
    alert('Este pedido no tiene teléfono de cliente registrado.')
    return
  }
  const firstName = (order.value?.customer_name || '').trim().split(' ')[0]
  const base = storeUrlForLinks.replace(/\/+$/, '')
  const links = whatsappReviewLinks.value.length > 0
    ? whatsappReviewLinks.value
    : [`${base}/resena`]
  const saludo = firstName ? `Hola ${firstName}, ` : 'Hola, '
  const message = `${saludo}soy de PITAYA LAB. Espero que estés disfrutando tu pedido ${order.value?.order_number || ''}. Me ayudarías muchísimo dejando tu reseña:\n${links.join('\n')}`
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank')
}

onMounted(async () => {
  try {
    const res = await $fetch(`/api/orders/${route.params.id}`)
    const data = res?.order
    order.value = data
    if (data?.shipping_carrier) trackingForm.carrier = data.shipping_carrier
    if (data?.tracking_number) trackingForm.trackingNumber = data.tracking_number
    if (data?.tracking_url) trackingForm.trackingUrl = data.tracking_url
  } catch (e) {
    console.error('Error cargando orden:', e)
  } finally {
    loading.value = false
  }
})

async function submitTracking() {
  if (!trackingForm.carrier || !trackingForm.trackingNumber) return
  savingTracking.value = true

  try {
    const res = await $fetch(`/api/orders/${order.value.id}`, {
      method: 'PUT',
      body: {
        shipping_carrier: trackingForm.carrier,
        tracking_number: trackingForm.trackingNumber,
        tracking_url: trackingForm.trackingUrl || null,
        status: order.value.status === 'confirmed' ? 'shipped' : order.value.status,
      },
    })

    order.value = res?.order || order.value
    if (order.value.status === 'confirmed') order.value.status = 'shipped'
    alert('✅ Guía guardada correctamente')
  } catch (e) {
    alert('Error al guardar guía: ' + e.message)
  } finally {
    savingTracking.value = false
  }
}

async function changeStatus(status) {
  changingStatus.value = true
  try {
    const res = await $fetch(`/api/orders/${order.value.id}`, {
      method: 'PUT',
      body: { status },
    })

    order.value = res?.order || order.value
  } catch (e) {
    alert('Error al cambiar estado: ' + e.message)
  } finally {
    changingStatus.value = false
  }
}

async function markAsPaid() {
  changingStatus.value = true
  try {
    const res = await $fetch(`/api/orders/${order.value.id}`, {
      method: 'PUT',
      body: { payment_status: 'paid' },
    })
    order.value = res?.order || order.value
    if (res?.fulfillment?.error) {
      alert('✅ Marcado como pagado. ' + res.fulfillment.error)
    } else {
      alert('✅ Pago marcado como Pagado')
    }
  } catch (e) {
    alert('Error al marcar pago: ' + e.message)
  } finally {
    changingStatus.value = false
  }
}

async function sendTrackingNotification() {
  if (!order.value.tracking_number) return
  sendingNotification.value = true
  try {
    // Llamar endpoint del admin que reenvía al store desde el servidor (sin CORS)
    const data = await $fetch('/api/orders/send-tracking-email', {
      method: 'POST',
      body: {
        orderNumber: order.value.order_number,
        customerEmail: order.value.customer_email,
        customerName: order.value.customer_name,
        trackingNumber: order.value.tracking_number,
        trackingCarrier: order.value.shipping_carrier,
        trackingUrl: order.value.tracking_url || '',
      },
    })

    if (data && data.sent) {
      alert('✅ Notificación con guía enviada al cliente')
    } else {
      alert('Error al enviar notificación: ' + (data?.error || 'Respuesta inesperada del servidor'))
    }
  } catch (e) {
    alert('Error al enviar notificación: ' + e.message)
  } finally {
    sendingNotification.value = false
  }
}

async function sendDeliveredNotification() {
  if (!order.value.customer_email) return
  sendingDelivered.value = true
  try {
    // Llamar endpoint del admin que reenvía al store desde el servidor (sin CORS)
    const data = await $fetch('/api/orders/send-delivered-email', {
      method: 'POST',
      body: {
        orderNumber: order.value.order_number,
        customerEmail: order.value.customer_email,
        customerName: order.value.customer_name,
        items: orderItems.value.map(i => ({ name: i?.name || '' })),
      },
    })

    if (data && data.sent) {
      alert('✅ Notificación de entrega + enlace de reseña enviados al cliente')
    } else {
      alert('Error al enviar notificación: ' + (data?.error || 'Respuesta inesperada del servidor'))
    }
  } catch (e) {
    alert('Error al enviar notificación: ' + e.message)
  } finally {
    sendingDelivered.value = false
  }
}

function formatPrice(price) {
  return Number(price || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })
}

function formatDate(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-MX', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}

function statusLabel(status) {
  const labels = { pending: 'Pendiente', confirmed: 'Confirmada', shipped: 'Enviada', delivered: 'Entregada', cancelled: 'Cancelada' }
  return labels[status] || status
}

function statusBadge(status) {
  const colors = {
    pending: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    confirmed: 'bg-blue-50 text-blue-700 border border-blue-200',
    shipped: 'bg-purple-50 text-purple-700 border border-purple-200',
    delivered: 'bg-green-50 text-green-700 border border-green-200',
    cancelled: 'bg-red-50 text-red-700 border border-red-200',
  }
  return colors[status] || 'bg-gray-50 text-gray-600 border border-gray-200'
}

function paymentLabel(status) {
  const labels = { paid: 'Pagado', pending: 'Pendiente', failed: 'Fallido', refunded: 'Reembolsado' }
  return labels[status] || status
}

function paymentBadge(status) {
  return status === 'paid' ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'
}

function paymentMethodLabel(method) {
  const labels = {
    clip: 'Link de pago Clip',
    spei: 'Transferencia SPEI',
    cash: 'Efectivo / Contra entrega',
    stripe: 'Stripe',
  }
  return labels[method] || method || '—'
}

function warehouseLabel(id) {
  const labels = {
    almacen_central: 'Almacén Central - Envía Fulfillment',
    almacen_local: 'Bodega Local - Gestión externa',
  }
  return labels[id] || id || '—'
}

function orderTypeLabel(type) {
  const labels = { retail: 'Retail', wholesale: 'Mayoreo B2B', event: 'Recuerdos/Evento' }
  return labels[type] || 'Retail'
}
</script>
