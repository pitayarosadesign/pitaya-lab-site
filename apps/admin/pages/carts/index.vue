<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Carritos abandonados</h1>
        <p class="text-sm text-gray-500 mt-1">
          Recupera clientes que llegaron al pago pero no completaron la compra.
        </p>
      </div>
      <div class="flex items-center gap-3">
        <NuxtLink
          to="/carts/plantillas"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 bg-white border border-gray-200 px-3 py-2 rounded-lg transition-colors"
        >
          ✉️ Plantillas de correo
        </NuxtLink>
        <select
          v-model="filterStatus"
          class="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        >
          <option value="">Todos</option>
          <option value="open">Abiertos</option>
          <option value="recovered">Recuperados</option>
          <option value="contacted">Contactados</option>
          <option value="converted">Convertidos</option>
          <option value="superseded">Reemplazados</option>
          <option value="expired">Expirados</option>
        </select>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-center py-20">
      <div class="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
      <p class="text-gray-500">Cargando carritos abandonados...</p>
    </div>

    <!-- Tabla -->
    <div v-else-if="filteredCarts.length > 0" class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <table class="w-full">
        <thead>
          <tr class="bg-gray-50 border-b border-gray-200">
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Cliente</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Productos</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Envío</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Fecha</th>
            <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Estado</th>
            <th class="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr
            v-for="cart in filteredCarts"
            :key="cart.id"
            class="hover:bg-gray-50 transition-colors"
          >
            <td class="px-6 py-4">
              <p class="text-sm font-medium text-gray-900">{{ cart.customer_name || '—' }}</p>
              <p class="text-xs text-gray-500">{{ cart.customer_email || 'Sin correo' }}</p>
              <p v-if="cart.customer_phone" class="text-xs text-gray-400">{{ cart.customer_phone }}</p>
            </td>
            <td class="px-6 py-4">
              <p class="text-sm text-gray-900">
                {{ itemCount(cart) }} {{ itemCount(cart) === 1 ? 'producto' : 'productos' }}
              </p>
              <p class="text-xs text-gray-500 max-w-xs truncate" :title="itemNames(cart)">
                {{ itemNames(cart) }}
              </p>
            </td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">
              ${{ formatPrice(cart.total) }}
            </td>
            <td class="px-6 py-4 text-sm text-gray-600">
              {{ cart.shipping_cost > 0 ? `$${formatPrice(cart.shipping_cost)}` : 'Gratis' }}
              <p class="text-[11px] text-gray-400">{{ methodLabel(cart.shipping_method) }}</p>
            </td>
            <td class="px-6 py-4 text-sm text-gray-600">
              {{ formatDate(cart.created_at) }}
            </td>
            <td class="px-6 py-4">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="statusBadge(cart.status)"
              >
                {{ statusLabel(cart.status) }}
              </span>
            </td>
            <td class="px-6 py-4 text-right">
              <div class="flex items-center justify-end gap-2">
                <button
                  @click="copyLink(cart)"
                  class="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg transition-colors"
                >
                  {{ copiedId === cart.id ? '✓ Copiado' : '🔗 Copiar enlace' }}
                </button>
                <button
                  v-if="cart.status !== 'converted' && cart.status !== 'contacted' && cart.status !== 'superseded'"
                  @click="markContacted(cart)"
                  class="text-xs font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Marcar contactado
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Vacío -->
    <div v-else class="text-center py-20 bg-white rounded-2xl border border-gray-200">
      <p class="text-5xl mb-4">🛒</p>
      <h3 class="text-lg font-semibold text-gray-900 mb-2">No hay carritos abandonados</h3>
      <p class="text-sm text-gray-500">Cuando un cliente llegue al pago y no complete la compra, aparecerá aquí.</p>
    </div>
  </div>
</template>

<script setup>
const config = useRuntimeConfig()
const loading = ref(true)
const carts = ref([])
const filterStatus = ref('')
const copiedId = ref('')

const filteredCarts = computed(() => {
  if (!filterStatus.value) return carts.value
  return carts.value.filter(c => c.status === filterStatus.value)
})

onMounted(async () => {
  try {
    const res = await $fetch('/api/carts')
    carts.value = res?.carts || []
  } catch (e) {
    console.error('Error cargando carritos abandonados:', e)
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
    hour: '2-digit',
    minute: '2-digit',
  })
}

function itemCount(cart) {
  const items = Array.isArray(cart.items) ? cart.items : []
  return items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0)
}

function itemNames(cart) {
  const items = Array.isArray(cart.items) ? cart.items : []
  return items.map(i => i.baseName || String(i.name || '').split(' - ')[0]).join(', ')
}

function statusLabel(status) {
  const labels = {
    open: 'Abierto',
    recovered: 'Recuperado',
    contacted: 'Contactado',
    converted: 'Convertido',
    superseded: 'Reemplazado',
    expired: 'Expirado',
  }
  return labels[status] || status
}

function statusBadge(status) {
  const colors = {
    open: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    recovered: 'bg-blue-50 text-blue-700 border border-blue-200',
    contacted: 'bg-purple-50 text-purple-700 border border-purple-200',
    converted: 'bg-green-50 text-green-700 border border-green-200',
    superseded: 'bg-gray-50 text-gray-500 border border-gray-200',
    expired: 'bg-red-50 text-red-700 border border-red-200',
  }
  return colors[status] || 'bg-gray-50 text-gray-600 border border-gray-200'
}

function methodLabel(method) {
  if (!method) return ''
  if (/pickup|recoge|punto/i.test(method)) return 'Recoge cerca de ti'
  return 'Envío a domicilio'
}

async function copyLink(cart) {
  const url = `${config.public.storeUrl}/recover/${cart.recover_token}`
  try {
    await navigator.clipboard.writeText(url)
    copiedId.value = cart.id
    setTimeout(() => {
      if (copiedId.value === cart.id) copiedId.value = ''
    }, 2000)
  } catch (e) {
    // Fallback para navegadores sin clipboard API
    const input = document.createElement('input')
    input.value = url
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
    copiedId.value = cart.id
    setTimeout(() => {
      if (copiedId.value === cart.id) copiedId.value = ''
    }, 2000)
  }
}

async function markContacted(cart) {
  try {
    await $fetch(`/api/carts/${cart.id}`, {
      method: 'PUT',
      body: { status: 'contacted' },
    })
    cart.status = 'contacted'
  } catch (e) {
    console.error('Error marcando como contactado:', e)
    alert('No se pudo actualizar el estado.')
  }
}
</script>
