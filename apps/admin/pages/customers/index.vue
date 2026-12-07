<template>
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center justify-between mb-8">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">👥 Clientes</h1>
        <p class="text-sm text-gray-500 mt-1">Gestiona los clientes registrados en la tienda</p>
      </div>
      <div class="flex items-center gap-3">
        <div class="text-sm text-gray-400">
          Total: <span class="font-semibold text-gray-900">{{ customers.length }}</span>
        </div>
        <button
          @click="openNewsletter"
          class="px-4 py-2 rounded-lg border border-primary-200 text-primary-700 hover:bg-primary-50 text-sm font-medium transition-colors"
        >
          ✉️ Enviar newsletter
        </button>
        <button
          @click="openCreate"
          class="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors"
        >
          + Nuevo cliente
        </button>
      </div>
    </div>

    <div v-if="loading" class="text-center py-20 text-gray-400">
      <p class="text-4xl mb-3">⏳</p>
      <p class="text-sm">Cargando clientes...</p>
    </div>

    <div v-else-if="customers.length === 0" class="text-center py-20 text-gray-400">
      <p class="text-4xl mb-3">👥</p>
      <p class="text-sm font-medium text-gray-600">No hay clientes registrados</p>
      <p class="text-xs mt-1">Los clientes aparecerán aquí cuando realicen una compra</p>
    </div>

    <div v-else class="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <th class="text-left px-6 py-3 font-medium text-gray-500">Cliente</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">Email</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">Teléfono</th>
              <th class="text-center px-6 py-3 font-medium text-gray-500">Órdenes</th>
              <th class="text-right px-6 py-3 font-medium text-gray-500">Total gastado</th>
              <th class="text-right px-6 py-3 font-medium text-gray-500">Registro</th>
              <th class="text-center px-6 py-3 font-medium text-gray-500">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="customer in customers" :key="customer.id" class="hover:bg-gray-50 transition-colors">
              <td class="px-6 py-4">
                <div class="font-medium text-gray-900">{{ customer.first_name || customer.last_name ? `${customer.first_name || ''} ${customer.last_name || ''}`.trim() : '—' }}</div>
                <div v-if="customer.notes" class="text-xs text-gray-400 mt-0.5">{{ customer.notes }}</div>
              </td>
              <td class="px-6 py-4 text-gray-500">{{ customer.email }}</td>
              <td class="px-6 py-4 text-gray-500">{{ customer.phone || '—' }}</td>
              <td class="px-6 py-4 text-center text-gray-900 font-medium">{{ customer.total_orders || 0 }}</td>
              <td class="px-6 py-4 text-right text-gray-900 font-medium">${{ Number(customer.total_spent || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 }) }} MXN</td>
              <td class="px-6 py-4 text-right text-gray-400 text-xs">
                {{ new Date(customer.created_at).toLocaleDateString('es-MX') }}
              </td>
              <td class="px-6 py-4 text-center">
                <button
                  @click="openEdit(customer)"
                  class="text-xs font-medium text-primary-600 hover:text-primary-700"
                >
                  ✏️ Editar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal de edición -->
    <div v-if="editingCustomer" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeEdit"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">Editar cliente</h3>
          <button @click="closeEdit" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form @submit.prevent="saveCustomer" class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Nombre</label>
              <input
                v-model="form.first_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Apellido</label>
              <input
                v-model="form.last_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Email *</label>
            <input
              v-model="form.email"
              type="email"
              required
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Teléfono</label>
            <input
              v-model="form.phone"
              type="tel"
              placeholder="Ej. 33 1234 5678"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Domicilio</label>
            <textarea
              v-model="form.address"
              rows="2"
              placeholder="Calle, número, colonia, ciudad, CP"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Nota</label>
            <textarea
              v-model="form.notes"
              rows="2"
              placeholder="Ej. Venta kit de muestra vía Clip/WhatsApp"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <p v-if="saveError" class="text-xs text-red-600">{{ saveError }}</p>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeEdit"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ saving ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de nuevo cliente -->
    <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeCreate"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">Nuevo cliente</h3>
          <button @click="closeCreate" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form @submit.prevent="saveNewCustomer" class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Nombre</label>
              <input
                v-model="createForm.first_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Apellido</label>
              <input
                v-model="createForm.last_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Email *</label>
            <input
              v-model="createForm.email"
              type="email"
              required
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Teléfono</label>
            <input
              v-model="createForm.phone"
              type="tel"
              placeholder="Ej. 33 1234 5678"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Domicilio</label>
            <textarea
              v-model="createForm.address"
              rows="2"
              placeholder="Calle, número, colonia, ciudad, CP"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Nota</label>
            <textarea
              v-model="createForm.notes"
              rows="2"
              placeholder="Ej. Venta kit de muestra vía Clip/WhatsApp"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <p v-if="createError" class="text-xs text-red-600">{{ createError }}</p>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeCreate"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="creating"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ creating ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de newsletter -->
    <div v-if="showNewsletterModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeNewsletter"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">✉️ Enviar newsletter</h3>
          <button @click="closeNewsletter" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form @submit.prevent="sendNewsletter" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Asunto *</label>
            <input
              v-model="newsletterForm.subject"
              type="text"
              required
              placeholder="Ej. Novedades de diciembre ✨"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Contenido *</label>
            <textarea
              v-model="newsletterForm.body"
              rows="8"
              required
              placeholder="Escribe el mensaje. Se enviará en texto plano (los saltos de línea se respetan)."
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-y"
            ></textarea>
          </div>

          <p class="text-xs text-gray-500">
            Se enviará a <strong class="text-gray-700">{{ newsletterRecipients }}</strong> clientes con correo
            registrado (los que se dieron de baja se omiten). Cada correo incluye enlace de baja.
          </p>

          <p v-if="newsletterError" class="text-xs text-red-600">{{ newsletterError }}</p>
          <p v-if="newsletterResult" class="text-xs text-green-700">{{ newsletterResult }}</p>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeNewsletter"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="sendingNewsletter"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ sendingNewsletter ? 'Enviando...' : 'Enviar' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
useSeoMeta({ title: 'Clientes | Panel Administrativo | PITAYA LAB' })

const loading = ref(true)
const customers = ref([])

// ---------- Edición ----------
const editingCustomer = ref(null)
const form = reactive({ first_name: '', last_name: '', email: '', phone: '', address: '', notes: '' })
const originalAddress = ref('')
const saving = ref(false)
const saveError = ref('')

// ---------- Creación ----------
const showCreateModal = ref(false)
const createForm = reactive({ first_name: '', last_name: '', email: '', phone: '', address: '', notes: '' })
const creating = ref(false)
const createError = ref('')

// ---------- Newsletter ----------
const showNewsletterModal = ref(false)
const newsletterForm = reactive({ subject: '', body: '' })
const sendingNewsletter = ref(false)
const newsletterError = ref('')
const newsletterResult = ref('')

const newsletterRecipients = computed(() =>
  customers.value.filter(c => c.email && !c.unsubscribed_at).length
)

function openNewsletter() {
  newsletterForm.subject = ''
  newsletterForm.body = ''
  newsletterError.value = ''
  newsletterResult.value = ''
  showNewsletterModal.value = true
}

function closeNewsletter() {
  showNewsletterModal.value = false
  sendingNewsletter.value = false
  newsletterError.value = ''
  newsletterResult.value = ''
}

async function sendNewsletter() {
  sendingNewsletter.value = true
  newsletterError.value = ''
  newsletterResult.value = ''
  try {
    const res = await $fetch('/api/customers/newsletter', {
      method: 'POST',
      body: { subject: newsletterForm.subject, body: newsletterForm.body },
    })
    if (res?.sent) {
      newsletterResult.value = `✅ Enviado a ${res.count} de ${res.total} clientes.`
      if (res.errors?.length) {
        newsletterResult.value += ` (${res.errors.length} fallos)`
      }
    } else {
      newsletterError.value = res?.error || 'No se pudo enviar la newsletter'
    }
  } catch (e) {
    newsletterError.value = e?.data?.message || e?.message || 'Error enviando la newsletter'
  } finally {
    sendingNewsletter.value = false
  }
}

// Convierte shipping_address (JSONB) a un texto plano para el formulario.
// Soporta tanto direcciones planas ({ line1 }) como anidadas de Stripe ({ address: {...} }).
function flatAddress(customer) {
  const raw = customer?.shipping_address
  if (!raw) return ''
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return '' }
  }
  const addr = data.address || data
  return [addr.line1, addr.line2, addr.city, addr.state, addr.postal_code]
    .filter(Boolean)
    .join(', ')
}

function openEdit(customer) {
  editingCustomer.value = customer
  form.first_name = customer.first_name || ''
  form.last_name = customer.last_name || ''
  form.email = customer.email || ''
  form.phone = customer.phone || ''
  form.address = flatAddress(customer)
  form.notes = customer.notes || ''
  originalAddress.value = form.address
  saveError.value = ''
}

function closeEdit() {
  editingCustomer.value = null
  saving.value = false
  saveError.value = ''
}

async function saveCustomer() {
  if (!editingCustomer.value) return
  saving.value = true
  saveError.value = ''
  try {
    const body = {
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      phone: form.phone,
      notes: form.notes,
    }
    // Solo envía domicilio si cambió (evita aplanar direcciones de Stripe intactas).
    if (form.address !== originalAddress.value) body.address = form.address

    const res = await $fetch(`/api/customers/${editingCustomer.value.id}`, {
      method: 'PUT',
      body,
    })
    if (res?.customer) {
      const idx = customers.value.findIndex(c => c.id === res.customer.id)
      if (idx !== -1) customers.value[idx] = res.customer
    }
    closeEdit()
  } catch (e) {
    saveError.value = e?.data?.message || e?.message || 'Error al guardar el cliente'
  } finally {
    saving.value = false
  }
}

function openCreate() {
  createForm.first_name = ''
  createForm.last_name = ''
  createForm.email = ''
  createForm.phone = ''
  createForm.address = ''
  createForm.notes = ''
  createError.value = ''
  showCreateModal.value = true
}

function closeCreate() {
  showCreateModal.value = false
  creating.value = false
  createError.value = ''
}

async function saveNewCustomer() {
  creating.value = true
  createError.value = ''
  try {
    const res = await $fetch('/api/customers', {
      method: 'POST',
      body: {
        first_name: createForm.first_name,
        last_name: createForm.last_name,
        email: createForm.email,
        phone: createForm.phone,
        address: createForm.address,
        notes: createForm.notes,
      },
    })
    if (res?.customer) {
      customers.value.unshift(res.customer)
    }
    closeCreate()
  } catch (e) {
    createError.value = e?.data?.message || e?.message || 'Error al crear el cliente'
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  try {
    const res = await $fetch('/api/customers')
    customers.value = res?.customers || []
  } catch (e) {
    console.error('Error cargando clientes:', e)
  } finally {
    loading.value = false
  }
})
</script>
