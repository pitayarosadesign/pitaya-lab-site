<template>
  <div class="max-w-6xl mx-auto space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">🎁 Kits</h1>
        <p class="text-sm text-gray-400 mt-1">
          Bundles armados con productos de stock. Su disponibilidad se calcula con los componentes y se venden con SKU propio registrable en Envía.
        </p>
      </div>
      <button
        v-if="!formOpen"
        @click="openForm()"
        class="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        + Nuevo kit
      </button>
    </div>

    <!-- Formulario crear/editar -->
    <div v-if="formOpen" class="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-bold text-gray-900">{{ form.id ? 'Editar kit' : 'Nuevo kit' }}</h2>
        <button @click="formOpen = false" class="text-sm text-gray-400 hover:text-gray-600">Cancelar</button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
          <input v-model="form.name" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Precio ($)</label>
          <input v-model.number="form.price" type="number" min="0" step="1" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">SKU</label>
          <input v-model="form.sku" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono uppercase" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Slug (opcional)</label>
          <input v-model="form.slug" type="text" placeholder="se genera solo" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <input v-model="form.subtitle" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="form.description" rows="2" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"></textarea>
        </div>
      </div>

      <!-- Componentes -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <label class="text-sm font-medium text-gray-700">Componentes</label>
          <button @click="addComponent" type="button" class="text-sm text-primary-600 hover:text-primary-700">+ Añadir producto</button>
        </div>
        <div class="space-y-2">
          <div v-for="(c, i) in form.components" :key="i" class="flex items-center gap-3">
            <select v-model="c.component_product_id" class="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
              <option value="" disabled>Selecciona producto</option>
              <option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }} ({{ p.sku }}) — stock {{ p.stock }}</option>
            </select>
            <input v-model.number="c.quantity" type="number" min="1" step="1" class="w-20 px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
            <button @click="form.components.splice(i, 1)" type="button" class="text-red-500 hover:text-red-700 text-sm">Quitar</button>
          </div>
          <p v-if="!form.components.length" class="text-xs text-gray-400">Sin componentes el kit quedará siempre agotado.</p>
        </div>
      </div>

      <div class="flex items-center justify-end pt-2 border-t border-gray-100">
        <button
          @click="save"
          :disabled="saving"
          class="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
        >
          {{ saving ? 'Guardando...' : (form.id ? 'Guardar cambios' : 'Crear kit') }}
        </button>
      </div>
    </div>

    <!-- Listado -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 text-left text-xs uppercase text-gray-400">
          <tr>
            <th class="px-4 py-3">Kit</th>
            <th class="px-4 py-3">SKU</th>
            <th class="px-4 py-3">Disponible</th>
            <th class="px-4 py-3">Componentes</th>
            <th class="px-4 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="k in kits" :key="k.id">
            <td class="px-4 py-3">
              <div class="font-semibold text-gray-900">{{ k.name }}</div>
              <div class="text-xs text-gray-400">{{ money(k.price) }}</div>
            </td>
            <td class="px-4 py-3 font-mono text-xs">{{ k.sku }}</td>
            <td class="px-4 py-3">
              <span :class="k.stock > 0 ? 'text-green-600 font-bold' : 'text-red-500'">{{ k.stock }}</span>
            </td>
            <td class="px-4 py-3 text-xs text-gray-500">
              <div v-for="c in k.components" :key="c.id">
                {{ c.quantity }} × {{ c.name || c.sku }} <span class="text-gray-300">(armables {{ c.canMake }})</span>
              </div>
            </td>
            <td class="px-4 py-3 text-right whitespace-nowrap">
              <button @click="registerEnvia(k)" class="text-xs text-primary-600 hover:text-primary-700 mr-3">Registrar en Envía</button>
              <button @click="openForm(k)" class="text-xs text-gray-500 hover:text-gray-700 mr-3">Editar</button>
              <button @click="remove(k)" class="text-xs text-red-500 hover:text-red-700">Eliminar</button>
            </td>
          </tr>
          <tr v-if="!kits.length">
            <td colspan="5" class="px-4 py-10 text-center text-gray-400">Aún no hay kits. Crea el primero con “+ Nuevo kit”.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
useSeoMeta({ title: 'Kits | PITAYA LAB' })

const supabase = useSupabase()
const kits = ref([])
const products = ref([])
const formOpen = ref(false)
const saving = ref(false)

const emptyForm = () => ({
  id: null,
  name: '',
  slug: '',
  sku: '',
  price: 0,
  subtitle: '',
  description: '',
  components: [],
})
const form = reactive(emptyForm())

function money(n) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n) || 0)
}

function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

function autoSku() {
  if (!form.sku && form.name) form.sku = 'KIT-' + slugify(form.name).toUpperCase()
}

watch(() => form.name, autoSku)

async function loadProducts() {
  const { data } = await supabase
    .from('products')
    .select('id, name, sku, stock')
    .eq('is_active', true)
    .eq('is_kit', false)
    .order('name')
  products.value = data || []
}

async function loadKits() {
  try {
    const res = await $fetch('/api/kits')
    kits.value = res.kits || []
  } catch (e) {
    console.error('Error cargando kits:', e)
  }
}

function openForm(kit) {
  if (kit) {
    form.id = kit.id
    form.name = kit.name
    form.slug = kit.slug
    form.sku = kit.sku
    form.price = Number(kit.price) || 0
    form.subtitle = kit.subtitle || ''
    form.description = kit.description || ''
    form.components = (kit.components || []).map(c => ({
      component_product_id: c.component_product_id,
      quantity: c.quantity,
    }))
  } else {
    Object.assign(form, emptyForm())
  }
  formOpen.value = true
}

function addComponent() {
  form.components.push({ component_product_id: '', quantity: 1 })
}

async function save() {
  if (!form.name.trim()) return alert('El nombre es obligatorio')
  if (!form.sku.trim()) return alert('El SKU es obligatorio')
  saving.value = true
  try {
    const payload = {
      name: form.name,
      slug: form.slug,
      sku: form.sku,
      price: form.price,
      subtitle: form.subtitle,
      description: form.description,
      components: form.components.filter(c => c.component_product_id),
    }
    if (form.id) {
      await $fetch(`/api/kits/${form.id}`, { method: 'PUT', body: payload })
    } else {
      await $fetch('/api/kits', { method: 'POST', body: payload })
    }
    formOpen.value = false
    Object.assign(form, emptyForm())
    await loadKits()
  } catch (e) {
    console.error('Error guardando kit:', e)
    alert('Error al guardar: ' + (e.data?.message || e.message))
  } finally {
    saving.value = false
  }
}

async function remove(kit) {
  if (!confirm(`¿Eliminar el kit "${kit.name}"?`)) return
  try {
    await $fetch(`/api/kits/${kit.id}`, { method: 'DELETE' })
    await loadKits()
  } catch (e) {
    alert('Error al eliminar: ' + (e.data?.message || e.message))
  }
}

async function registerEnvia(kit) {
  if (!confirm(`Registrar "${kit.name}" (${kit.sku}) en Envía Fulfillment?`)) return
  try {
    await $fetch('/api/kits/register-envia', { method: 'POST', body: { productId: kit.id } })
    alert('✅ Kit registrado en Envía. Vincula sus componentes desde el panel de Envía.')
  } catch (e) {
    console.error('Error registrando en Envía:', e)
    alert('Error al registrar en Envía: ' + (e.data?.message || e.message))
  }
}

onMounted(async () => {
  await Promise.all([loadProducts(), loadKits()])
})
</script>
