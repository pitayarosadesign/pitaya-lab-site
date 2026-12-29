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
          <option value="archived">Archivados</option>
        </select>
        <select
          v-model="filterAge"
          class="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        >
          <option value="">Cualquier fecha</option>
          <option value="7">Últimos 7 días</option>
          <option value="30">Últimos 30 días</option>
          <option value="90">Últimos 90 días</option>
          <option value="older90">Más de 90 días</option>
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
                  v-if="cart.customer_email && cart.status !== 'converted' && cart.status !== 'superseded'"
                  @click="openEmailModal(cart)"
                  class="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg transition-colors"
                >
                  ✉️ Enviar correo
                </button>
                <button
                  v-if="cart.customer_phone && cart.status !== 'converted' && cart.status !== 'superseded'"
                  @click="sendWhatsApp(cart)"
                  :disabled="sendingWhatsApp === cart.id"
                  class="inline-flex items-center gap-1 text-xs font-medium text-green-600 hover:text-green-700 bg-green-50 hover:bg-green-100 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                >
                  {{ sendingWhatsApp === cart.id ? 'Enviando…' : '💬 WhatsApp' }}
                </button>
                <button
                  v-if="cart.status !== 'converted' && cart.status !== 'contacted' && cart.status !== 'superseded'"
                  @click="markContacted(cart)"
                  class="text-xs font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Marcar contactado
                </button>
                <button
                  v-if="cart.status !== 'converted' && cart.status !== 'archived'"
                  @click="archiveCart(cart)"
                  class="text-xs font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Archivar
                </button>
                <button
                  v-if="cart.status !== 'converted'"
                  @click="deleteCart(cart)"
                  class="text-xs font-medium text-red-500 hover:text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
                >
                  Eliminar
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
      <h3 class="text-lg font-semibold text-gray-900 mb-2">
        {{ loadError ? 'No se pudieron cargar los carritos' : (carts.length === 0 ? 'No hay carritos abandonados' : 'Sin resultados') }}
      </h3>
      <p class="text-sm text-gray-500">
        {{ loadError || (carts.length === 0 ? 'Cuando un cliente llegue al pago y no complete la compra, aparecerá aquí.' : 'No hay carritos que coincidan con los filtros seleccionados.') }}
      </p>
    </div>

    <!-- Modal de envío de correo -->
    <div v-if="emailCart" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeEmailModal"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">✉️ Enviar correo de recuperación</h3>
          <button @click="closeEmailModal" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <div class="mb-4 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
          <p class="text-gray-700">
            <strong>{{ emailCart.customer_name || 'Cliente' }}</strong>
            <span class="text-gray-400"> · </span>
            <span class="text-gray-500">{{ emailCart.customer_email }}</span>
          </p>
        </div>

        <form @submit.prevent="sendEmail" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Plantilla</label>
            <select
              v-model="emailForm.templateKey"
              @change="applyEmailTemplate"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            >
              <option v-for="(t, key) in emailTemplates" :key="key" :value="key">{{ t.name }}</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Asunto</label>
            <input
              v-model="emailForm.subject"
              type="text"
              required
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Cuerpo del correo</label>
            <textarea
              v-model="emailForm.body"
              rows="10"
              required
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-y leading-relaxed"
            ></textarea>
            <p class="text-xs text-gray-400 mt-1">
              Marcadores ya reemplazados con los datos del carrito. Puedes editar antes de enviar.
            </p>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Vista previa</label>
            <div class="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700 whitespace-pre-line max-h-56 overflow-y-auto">
              {{ emailForm.body || '—' }}
            </div>
          </div>

          <p v-if="emailError" class="text-xs text-red-600">{{ emailError }}</p>
          <p v-if="emailResult" class="text-xs text-green-700">{{ emailResult }}</p>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeEmailModal"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="sendingEmail"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ sendingEmail ? 'Enviando...' : 'Enviar correo' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
const config = useRuntimeConfig()
const loading = ref(true)
const carts = ref([])
const loadError = ref('')
const filterStatus = ref('')
const filterAge = ref('')
const copiedId = ref('')

// ---------- Envío de correo de recuperación ----------
const emailCart = ref(null)
const emailTemplates = ref({})
const emailForm = reactive({ templateKey: 'reminder', subject: '', body: '' })
const sendingEmail = ref(false)
const emailError = ref('')
const emailResult = ref('')
const sendingWhatsApp = ref('')

const filteredCarts = computed(() => {
  let list = carts.value

  if (filterStatus.value) {
    list = list.filter(c => c.status === filterStatus.value)
  }

  if (filterAge.value) {
    const now = Date.now()
    const dayMs = 86400000
    if (filterAge.value === 'older90') {
      list = list.filter(c => {
        const t = new Date(c.created_at).getTime()
        return t && (now - t) / dayMs > 90
      })
    } else {
      const maxDays = Number(filterAge.value)
      list = list.filter(c => {
        const t = new Date(c.created_at).getTime()
        return t && (now - t) / dayMs <= maxDays
      })
    }
  }

  return list
})

onMounted(async () => {
  try {
    const res = await $fetch('/api/carts')
    carts.value = res?.carts || []
  } catch (e) {
    console.error('Error cargando carritos abandonados:', e)
    loadError.value = e?.data?.message || e?.message || 'No se pudo conectar con el servidor.'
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
    archived: 'Archivado',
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
    archived: 'bg-slate-50 text-slate-500 border border-slate-200',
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

async function archiveCart(cart) {
  try {
    await $fetch(`/api/carts/${cart.id}`, {
      method: 'PUT',
      body: { status: 'archived' },
    })
    cart.status = 'archived'
  } catch (e) {
    console.error('Error archivando carrito:', e)
    alert('No se pudo archivar el carrito.')
  }
}

async function deleteCart(cart) {
  const label = cart.customer_name || cart.customer_email || 'este carrito'
  if (!confirm(`¿Eliminar permanentemente el carrito de ${label}? Esta acción no se puede deshacer.`)) {
    return
  }
  try {
    await $fetch(`/api/carts/${cart.id}`, { method: 'DELETE' })
    carts.value = carts.value.filter(c => c.id !== cart.id)
  } catch (e) {
    console.error('Error eliminando carrito:', e)
    alert('No se pudo eliminar el carrito.')
  }
}

async function openEmailModal(cart) {
  emailError.value = ''
  emailResult.value = ''
  emailCart.value = cart

  if (!Object.keys(emailTemplates.value).length) {
    try {
      const res = await $fetch('/api/carts/templates')
      emailTemplates.value = res?.templates || {}
    } catch (e) {
      console.error('Error cargando plantillas:', e)
      alert('No se pudieron cargar las plantillas de correo.')
      emailCart.value = null
      return
    }
  }

  emailForm.templateKey = 'reminder'
  applyEmailTemplate()
}

function closeEmailModal() {
  emailCart.value = null
  emailError.value = ''
  emailResult.value = ''
}

// Reemplaza los marcadores de la plantilla con los datos del carrito actual.
function applyEmailTemplate() {
  const t = emailTemplates.value[emailForm.templateKey]
  if (!t || !emailCart.value) return

  const cart = emailCart.value
  const name = cart.customer_name || 'cliente'
  const token = cart.recover_token || ''
  const productList = Array.isArray(cart.items)
    ? cart.items
        .map(i => {
          const qty = Number(i.quantity) || 1
          const label = i.baseName || String(i.name || '').split(' - ')[0] || 'Producto'
          const price = Number(i.price) || 0
          return `• ${label}${qty > 1 ? ` × ${qty}` : ''} — $${(price / 100).toLocaleString('es-MX', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`
        })
        .join('\n')
    : ''

  const replace = text =>
    String(text || '')
      .split('[Nombre]').join(name)
      .split('[Lista de productos del carrito]').join(productList)
      .split('[TOKEN]').join(token)

  emailForm.subject = replace(t.subject)
  emailForm.body = replace(t.body)
}

async function sendEmail() {
  if (!emailCart.value) return
  sendingEmail.value = true
  emailError.value = ''
  emailResult.value = ''

  try {
    const res = await $fetch('/api/carts/send', {
      method: 'POST',
      body: {
        id: emailCart.value.id,
        templateKey: emailForm.templateKey,
        subject: emailForm.subject,
        body: emailForm.body,
      },
    })
    emailCart.value.status = 'contacted'
    emailResult.value = `✅ Correo enviado a ${res.email}`
    setTimeout(closeEmailModal, 1200)
  } catch (e) {
    emailError.value = e?.data?.message || e?.message || 'Error enviando el correo'
  } finally {
    sendingEmail.value = false
  }
}

async function sendWhatsApp(cart) {
  sendingWhatsApp.value = cart.id
  try {
    const res = await $fetch('/api/carts/send-whatsapp', {
      method: 'POST',
      body: { id: cart.id },
    })
    if (res?.sent) {
      cart.status = 'contacted'
      alert('✅ WhatsApp enviado al cliente')
    } else if (res?.waMeUrl) {
      // WhatsApp Cloud API no configurada: abrir click-to-chat para envío manual.
      window.open(res.waMeUrl, '_blank', 'noopener')
      alert('Se abrió WhatsApp con el mensaje listo. Revisa, presiona enviar y luego marca el carrito como contactado.')
    } else {
      alert('No se pudo preparar el mensaje de WhatsApp')
    }
  } catch (e) {
    alert(e?.data?.message || e?.message || 'Error enviando WhatsApp')
  } finally {
    sendingWhatsApp.value = ''
  }
}
</script>
