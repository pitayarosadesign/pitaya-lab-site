<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Órdenes</h1>
        <p class="text-sm text-gray-500 mt-1">Gestiona los pedidos de tus clientes</p>
      </div>
      <div class="flex items-center gap-3">
        <select
          v-model="filterStatus"
          class="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        >
          <option value="">Todos los estados</option>
          <option value="pending">Pendiente</option>
          <option value="confirmed">Confirmada</option>
          <option value="shipped">Enviada</option>
          <option value="delivered">Entregada</option>
          <option value="cancelled">Cancelada</option>
        </select>
        <select
          v-model="filterPayment"
          class="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        >
          <option value="">Todos los pagos</option>
          <option value="paid">Pagado</option>
          <option value="pending">Pendiente</option>
          <option value="failed">Fallido</option>
          <option value="refunded">Reembolsado</option>
        </select>
        <select
          v-model="filterType"
          class="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        >
          <option value="">Todos los tipos</option>
          <option value="retail">Retail</option>
          <option value="wholesale">Mayoreo B2B</option>
          <option value="event">Recuerdos/Evento</option>
        </select>
        <select
          v-model="filterChannel"
          class="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        >
          <option value="">Todos los canales</option>
          <option value="tienda_online">Tienda en línea</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="facebook">Facebook</option>
          <option value="otro">Otro</option>
        </select>
        <NuxtLink
          to="/orders/nueva"
          class="inline-flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          + Nueva venta
        </NuxtLink>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-center py-20">
      <div class="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
      <p class="text-gray-500">Cargando órdenes...</p>
    </div>

    <!-- Tabla -->
    <div v-else-if="filteredOrders.length > 0" class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <table class="w-full">
        <thead>
          <tr class="bg-gray-50 border-b border-gray-200">
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Pedido</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Cliente</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Tipo</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Canal</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Fecha</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Estado</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Pago</th>
            <th class="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr
            v-for="order in filteredOrders"
            :key="order.id"
            class="hover:bg-gray-50 transition-colors"
          >
            <td class="px-6 py-4">
              <NuxtLink :to="`/orders/${order.id}`" class="font-mono text-sm font-medium text-primary-600 hover:text-primary-700">
                {{ order.order_number }}
              </NuxtLink>
              <div v-if="isPickup(order)" class="mt-1">
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200">
                  📍 RECOGE CERCA DE TI
                </span>
                <p v-if="pickupDetail(order)" class="text-[11px] text-gray-500 mt-0.5">
                  {{ pickupDetail(order) }}
                </p>
              </div>
            </td>
            <td class="px-6 py-4">
              <p class="text-sm font-medium text-gray-900">{{ order.customer_name || '—' }}</p>
              <p class="text-xs text-gray-500">{{ order.customer_email }}</p>
            </td>
            <td class="px-6 py-4">
              <span
                class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="orderTypeBadge(order.order_type)"
              >
                {{ orderTypeEmoji(order.order_type) }} {{ orderTypeLabel(order.order_type) }}
              </span>
              <p v-if="order.event_date" class="text-[11px] text-gray-400 mt-1">
                📅 {{ formatDate(order.event_date).split(',')[0] }}
              </p>
            </td>
            <td class="px-6 py-4">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="channelBadge(order.sales_channel)"
              >
                {{ channelLabel(order.sales_channel) }}
              </span>
            </td>
            <td class="px-6 py-4 text-sm text-gray-600">
              {{ formatDate(order.created_at) }}
            </td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">
              ${{ formatPrice(order.total) }}
            </td>
            <td class="px-6 py-4">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="statusBadge(order.status)"
              >
                {{ statusLabel(order.status) }}
              </span>
            </td>
            <td class="px-6 py-4">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="paymentBadge(order.payment_status)"
              >
                {{ paymentLabel(order.payment_status) }}
              </span>
            </td>
            <td class="px-6 py-4 text-right">
              <NuxtLink
                :to="`/orders/${order.id}`"
                class="text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                Ver detalle →
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Vacío -->
    <div v-else class="text-center py-20 bg-white rounded-2xl border border-gray-200">
      <p class="text-5xl mb-4">📦</p>
      <h3 class="text-lg font-semibold text-gray-900 mb-2">No hay órdenes</h3>
      <p class="text-sm text-gray-500">Cuando los clientes realicen compras, aparecerán aquí.</p>
    </div>
  </div>
</template>

<script setup>
const loading = ref(true)
const orders = ref([])
const filterStatus = ref('')
const filterPayment = ref('')
const filterType = ref('')
const filterChannel = ref('')

const filteredOrders = computed(() => {
  return orders.value.filter(o => {
    if (filterStatus.value && o.status !== filterStatus.value) return false
    if (filterPayment.value && o.payment_status !== filterPayment.value) return false
    if (filterType.value && (o.order_type || 'retail') !== filterType.value) return false
    if (filterChannel.value && (o.sales_channel || 'tienda_online') !== filterChannel.value) return false
    return true
  })
})

onMounted(async () => {
  try {
    const res = await $fetch('/api/orders')
    orders.value = res?.orders || []
  } catch (e) {
    console.error('Error cargando órdenes:', e)
  } finally {
    loading.value = false
  }
})

function formatPrice(price) {
  return Number(price || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })
}

function formatDate(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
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
  const colors = {
    paid: 'bg-green-50 text-green-700 border border-green-200',
    pending: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    failed: 'bg-red-50 text-red-700 border border-red-200',
    refunded: 'bg-orange-50 text-orange-700 border border-orange-200',
  }
  return colors[status] || 'bg-gray-50 text-gray-600 border border-gray-200'
}

function orderTypeLabel(type) {
  const labels = { retail: 'Retail', wholesale: 'Mayoreo', event: 'Recuerdos/Evento' }
  return labels[type] || 'Retail'
}

function orderTypeBadge(type) {
  const colors = {
    retail: 'bg-gray-50 text-gray-600 border border-gray-200',
    wholesale: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    event: 'bg-amber-50 text-amber-700 border border-amber-200',
  }
  return colors[type] || colors.retail
}

function orderTypeEmoji(type) {
  const icons = { retail: '🛍️', wholesale: '📦', event: '💍' }
  return icons[type] || '🛍️'
}

function channelLabel(channel) {
  const labels = { tienda_online: 'Tienda en línea', whatsapp: 'WhatsApp', facebook: 'Facebook', otro: 'Otro' }
  return labels[channel] || channel || 'Tienda en línea'
}

function channelBadge(channel) {
  const colors = {
    tienda_online: 'bg-blue-50 text-blue-700 border border-blue-200',
    whatsapp: 'bg-green-50 text-green-700 border border-green-200',
    facebook: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    otro: 'bg-gray-50 text-gray-600 border border-gray-200',
  }
  return colors[channel] || colors.otro
}

function pickupDetail(order) {
  const a = order?.shipping_address
  if (!a) return ''
  const carrier = a.shipping_carrier || a.pickup_branch || ''
  const carrierService = [carrier, a.shipping_service].filter(Boolean).join(' · ')
  return [carrierService, a.shipping_branch_name, a.shipping_branch_address].filter(Boolean).join(' · ')
}

function isPickup(order) {
  const a = order?.shipping_address
  return !!a?.shipping_carrier || !!a?.pickup_branch || /punto\s?post|recoge/i.test(order?.shipping_method || '')
}
</script>
