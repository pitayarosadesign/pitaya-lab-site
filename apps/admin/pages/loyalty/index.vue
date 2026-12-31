<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Lealtad</h1>
        <p class="text-sm text-gray-500 mt-1">Puntos por compra y cupones exclusivos para clientes recurrentes</p>
      </div>
      <button
        @click="startCreate"
        class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
        </svg>
        Nueva recompensa
      </button>
    </div>

    <!-- Totales del programa -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div class="bg-white rounded-xl border border-gray-200 p-5">
        <p class="text-xs font-medium text-gray-500 uppercase">Clientes con puntos</p>
        <p class="mt-2 text-2xl font-bold text-gray-900">{{ stats.members }}</p>
      </div>
      <div class="bg-white rounded-xl border border-gray-200 p-5">
        <p class="text-xs font-medium text-gray-500 uppercase">Puntos vigentes</p>
        <p class="mt-2 text-2xl font-bold text-gray-900">{{ stats.outstanding }}</p>
      </div>
      <div class="bg-white rounded-xl border border-gray-200 p-5">
        <p class="text-xs font-medium text-gray-500 uppercase">Puntos otorgados</p>
        <p class="mt-2 text-2xl font-bold text-green-600">{{ stats.awarded }}</p>
      </div>
      <div class="bg-white rounded-xl border border-gray-200 p-5">
        <p class="text-xs font-medium text-gray-500 uppercase">Puntos canjeados</p>
        <p class="mt-2 text-2xl font-bold text-amber-600">{{ stats.redeemed }}</p>
      </div>
    </div>

    <!-- Configuración -->
    <div class="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
      <h3 class="text-lg font-bold text-gray-900 mb-4">Configuración</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Pesos por punto</label>
          <input
            v-model="loyaltyConfig.mxn_per_point"
            type="number"
            min="1"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
          <p class="text-xs text-gray-400 mt-1.5">Ej. 10 = 1 punto por cada $10 MXN pagados</p>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Saldo mínimo para canjear</label>
          <input
            v-model="loyaltyConfig.min_redeem_points"
            type="number"
            min="0"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
          <p class="text-xs text-gray-400 mt-1.5">0 = sin mínimo</p>
        </div>
        <div class="flex items-end">
          <label class="flex items-center gap-2 cursor-pointer pb-2">
            <input v-model="loyaltyConfig.enabled" type="checkbox" class="rounded text-primary-600 focus:ring-primary-100" />
            <span class="text-sm text-gray-700">Programa activo</span>
          </label>
        </div>
      </div>
      <div class="flex items-center gap-3 pt-5 mt-5 border-t border-gray-100">
        <button
          @click="saveConfig"
          :disabled="saving"
          class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-6 py-2 rounded-lg transition-colors disabled:opacity-50"
        >
          {{ saving ? 'Guardando...' : 'Guardar configuración' }}
        </button>
        <span v-if="configMessage" class="text-xs" :class="configError ? 'text-red-600' : 'text-green-600'">
          {{ configMessage }}
        </span>
      </div>
    </div>

    <!-- Formulario de recompensa -->
    <div v-if="showForm" class="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
      <h3 class="text-lg font-bold text-gray-900 mb-4">{{ editingReward ? 'Editar recompensa' : 'Nueva recompensa' }}</h3>
      <form @submit.prevent="saveReward" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Nombre *</label>
          <input
            v-model="form.name"
            type="text"
            placeholder="Envío gratis"
            required
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Puntos requeridos *</label>
          <input
            v-model="form.points_cost"
            type="number"
            min="1"
            placeholder="80"
            required
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Tipo de descuento</label>
          <select
            v-model="form.discount_type"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          >
            <option value="percentage">Porcentaje (%)</option>
            <option value="fixed_amount">Monto fijo ($)</option>
            <option value="free_shipping">Envío gratis</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Valor *</label>
          <input
            v-model="form.discount_value"
            type="number"
            min="0"
            step="0.01"
            :disabled="form.discount_type === 'free_shipping'"
            :placeholder="form.discount_type === 'percentage' ? 'Ej: 15' : 'Ej: 100'"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 disabled:bg-gray-50 disabled:text-gray-400"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Compra mínima ($)</label>
          <input
            v-model="form.minimum_order_amount"
            type="number"
            min="0"
            placeholder="0 = sin mínimo"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">Vigencia del cupón (días)</label>
          <input
            v-model="form.validity_days"
            type="number"
            min="1"
            placeholder="60"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
        </div>
        <div class="md:col-span-2 lg:col-span-3">
          <label class="block text-xs font-medium text-gray-600 mb-1">Descripción</label>
          <input
            v-model="form.description"
            type="text"
            placeholder="Envío sin costo en tu siguiente pedido"
            class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
          />
        </div>
        <div class="flex items-center gap-6 pt-2">
          <label class="flex items-center gap-2 cursor-pointer">
            <input v-model="form.is_active" type="checkbox" class="rounded text-primary-600 focus:ring-primary-100" />
            <span class="text-sm text-gray-700">Activa</span>
          </label>
        </div>
        <div class="flex items-center gap-3 pt-2 md:col-span-2 lg:col-span-3">
          <button
            type="submit"
            :disabled="saving"
            class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-6 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {{ saving ? 'Guardando...' : editingReward ? 'Actualizar' : 'Crear recompensa' }}
          </button>
          <button
            type="button"
            @click="showForm = false"
            class="text-sm text-gray-500 hover:text-gray-700 font-medium"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>

    <!-- Recompensas -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6">
      <div class="px-6 py-4 border-b border-gray-100">
        <h3 class="text-lg font-bold text-gray-900">Recompensas</h3>
        <p class="text-xs text-gray-500 mt-1">Cada canje genera un cupón exclusivo de un solo uso</p>
      </div>
      <div v-if="rewards.length > 0" class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Recompensa</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Puntos</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Descuento</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Mínimo</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Vigencia</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Estado</th>
              <th class="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="reward in rewards" :key="reward.id" class="hover:bg-gray-50">
              <td class="px-6 py-4">
                <div class="font-medium text-gray-900">{{ reward.name }}</div>
                <div v-if="reward.description" class="text-xs text-gray-400">{{ reward.description }}</div>
              </td>
              <td class="px-6 py-4 text-gray-900 font-medium">{{ reward.points_cost }}</td>
              <td class="px-6 py-4 text-gray-700">{{ describeReward(reward) }}</td>
              <td class="px-6 py-4 text-gray-600">
                {{ Number(reward.minimum_order_amount) > 0 ? `$${reward.minimum_order_amount}` : '—' }}
              </td>
              <td class="px-6 py-4 text-gray-600">{{ reward.validity_days }} días</td>
              <td class="px-6 py-4">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  :class="reward.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-500'"
                >
                  {{ reward.is_active ? 'Activa' : 'Inactiva' }}
                </span>
              </td>
              <td class="px-6 py-4 text-right">
                <button @click="editReward(reward)" class="text-sm text-primary-600 hover:text-primary-700 font-medium mr-3">
                  Editar
                </button>
                <button @click="deleteReward(reward.id)" class="text-sm text-red-500 hover:text-red-600 font-medium">
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="text-center py-12">
        <p class="text-sm text-gray-500">Aún no hay recompensas. Crea la primera.</p>
      </div>
    </div>

    <!-- Movimientos recientes -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-gray-100">
        <h3 class="text-lg font-bold text-gray-900">Movimientos recientes</h3>
        <p class="text-xs text-gray-500 mt-1">Últimos 100 movimientos del programa</p>
      </div>
      <div v-if="transactions.length > 0" class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Cliente</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Concepto</th>
              <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Cupón</th>
              <th class="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Puntos</th>
              <th class="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Fecha</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="tx in transactions" :key="tx.id" class="hover:bg-gray-50">
              <td class="px-6 py-4 text-gray-700">{{ tx.customer_email }}</td>
              <td class="px-6 py-4 text-gray-700">{{ tx.description || labelForType(tx.type) }}</td>
              <td class="px-6 py-4 font-mono text-xs text-gray-600">{{ tx.coupon_code || '—' }}</td>
              <td class="px-6 py-4 text-right font-semibold" :class="tx.points >= 0 ? 'text-green-600' : 'text-amber-600'">
                {{ tx.points >= 0 ? '+' : '' }}{{ tx.points }}
              </td>
              <td class="px-6 py-4 text-right text-gray-400 text-xs">{{ formatDate(tx.created_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="text-center py-12">
        <p class="text-sm text-gray-500">Sin movimientos todavía.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
const loading = ref(true)
const saving = ref(false)
const showForm = ref(false)
const editingReward = ref(null)

const rewards = ref([])
const transactions = ref([])
const stats = reactive({ members: 0, outstanding: 0, awarded: 0, redeemed: 0 })

const loyaltyConfig = reactive({ enabled: true, mxn_per_point: 10, min_redeem_points: 0 })
const configMessage = ref('')
const configError = ref(false)

const form = reactive(getDefaultForm())

function getDefaultForm() {
  return {
    name: '',
    description: '',
    points_cost: '',
    discount_type: 'percentage',
    discount_value: '',
    minimum_order_amount: 0,
    validity_days: 60,
    is_active: true,
  }
}

onMounted(async () => {
  await Promise.all([loadRewards(), loadTransactions(), loadConfig()])
  loading.value = false
})

async function loadConfig() {
  try {
    const res = await $fetch('/api/loyalty/config')
    Object.assign(loyaltyConfig, res)
  } catch (e) {
    console.error('Error cargando configuración de lealtad:', e)
  }
}

async function saveConfig() {
  saving.value = true
  configMessage.value = ''
  configError.value = false
  try {
    await $fetch('/api/loyalty/config', {
      method: 'PUT',
      body: {
        enabled: loyaltyConfig.enabled === true,
        mxn_per_point: Number(loyaltyConfig.mxn_per_point) || 10,
        min_redeem_points: Number(loyaltyConfig.min_redeem_points) || 0,
      },
    })
    configMessage.value = 'Configuración guardada'
  } catch (e) {
    configError.value = true
    configMessage.value = 'Error: ' + (e.data?.message || e.message)
  } finally {
    saving.value = false
  }
}

async function loadRewards() {
  try {
    const res = await $fetch('/api/loyalty/rewards')
    rewards.value = res?.rewards || []
  } catch (e) {
    console.error('Error cargando recompensas:', e)
    alert('Error al cargar recompensas: ' + (e.data?.message || e.message))
  }
}

async function loadTransactions() {
  try {
    const res = await $fetch('/api/loyalty/transactions')
    transactions.value = res?.transactions || []
    Object.assign(stats, res?.stats || {})
  } catch (e) {
    console.error('Error cargando movimientos:', e)
  }
}

function startCreate() {
  editingReward.value = null
  Object.assign(form, getDefaultForm())
  showForm.value = true
}

function editReward(reward) {
  editingReward.value = reward
  Object.assign(form, {
    name: reward.name,
    description: reward.description || '',
    points_cost: reward.points_cost,
    discount_type: reward.discount_type,
    discount_value: reward.discount_value,
    minimum_order_amount: reward.minimum_order_amount,
    validity_days: reward.validity_days,
    is_active: reward.is_active !== false,
  })
  showForm.value = true
}

async function saveReward() {
  if (!form.name.trim()) return
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      points_cost: Number(form.points_cost),
      discount_type: form.discount_type,
      discount_value: form.discount_type === 'free_shipping' ? 0 : Number(form.discount_value) || 0,
      minimum_order_amount: Number(form.minimum_order_amount) || 0,
      validity_days: Number(form.validity_days) || 60,
      is_active: form.is_active === true,
    }
    if (editingReward.value) {
      await $fetch(`/api/loyalty/rewards/${editingReward.value.id}`, { method: 'PUT', body: payload })
    } else {
      await $fetch('/api/loyalty/rewards', { method: 'POST', body: payload })
    }
    showForm.value = false
    editingReward.value = null
    await loadRewards()
  } catch (e) {
    alert('Error al guardar recompensa: ' + (e.data?.message || e.message))
  } finally {
    saving.value = false
  }
}

async function deleteReward(id) {
  if (!confirm('¿Eliminar esta recompensa? Los cupones ya generados no se ven afectados.')) return
  try {
    await $fetch(`/api/loyalty/rewards/${id}`, { method: 'DELETE' })
    rewards.value = rewards.value.filter(r => r.id !== id)
  } catch (e) {
    alert('Error al eliminar recompensa: ' + (e.data?.message || e.message))
  }
}

function describeReward(reward) {
  if (reward.discount_type === 'percentage') return `${reward.discount_value}%`
  if (reward.discount_type === 'fixed_amount') return `$${reward.discount_value}`
  return 'Envío gratis'
}

function labelForType(type) {
  if (type === 'earned') return 'Puntos por compra'
  if (type === 'redeemed') return 'Canje de recompensa'
  return 'Ajuste de puntos'
}

function formatDate(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
}
</script>
