<template>
  <div class="max-w-6xl mx-auto space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">🎁 Kits</h1>
        <p class="text-sm text-gray-400 mt-1">
          Bundles armados con productos de stock. Su disponibilidad se calcula con los componentes y se venden con SKU propio registrable en Envía.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <a
          href="/api/kits/export-envia"
          download
          class="px-4 py-2.5 border border-gray-200 hover:border-primary-400 text-gray-600 hover:text-primary-700 rounded-lg text-sm font-medium transition-colors"
        >
          ⬇ Plantilla Envía
        </a>
        <button
          v-if="!formOpen"
          @click="openForm()"
          class="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          + Nuevo kit
        </button>
      </div>
    </div>

    <!-- Formulario crear/editar -->
    <div v-if="formOpen" class="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <h2 class="text-lg font-bold text-gray-900">{{ form.id ? 'Editar kit' : 'Nuevo kit' }}</h2>
          <button
            type="button"
            @click="form.is_seasonal = !form.is_seasonal"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all"
            :class="form.is_seasonal ? 'bg-red-50 border-red-200 text-red-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'"
          >
            <span :class="form.is_seasonal ? '' : 'opacity-30'">🎀</span>
            {{ form.is_seasonal ? 'De temporada' : 'Marcar temporada' }}
          </button>
        </div>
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
          <label class="block text-sm font-medium text-gray-700 mb-1">Precio comparativa ($)</label>
          <input v-model.number="form.compareAtPrice" @input="compareAtTouched = true" type="number" min="0" step="0.01" placeholder="Precio tachado" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
          <p class="text-xs text-gray-400 mt-1">
            Suma de componentes: <span class="font-semibold text-gray-600">{{ money(componentsTotal) }}</span>
            <button v-if="componentsTotal > 0 && form.compareAtPrice !== componentsTotal" type="button" @click="useComponentsTotal" class="ml-2 text-primary-600 hover:text-primary-700 font-medium">Usar suma</button>
          </p>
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

      <!-- Imagen principal -->
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-2">Imagen principal</label>
        <div class="flex items-center gap-4">
          <div class="w-24 h-24 rounded-xl overflow-hidden bg-gray-50 border border-gray-200 flex items-center justify-center flex-shrink-0">
            <img v-if="form.imagePreview" :src="form.imagePreview" class="w-full h-full object-cover" alt="Imagen del kit" />
            <span v-else class="text-gray-300 text-3xl">🎁</span>
          </div>
          <label class="cursor-pointer px-4 py-2 border border-gray-200 hover:border-primary-400 text-gray-600 hover:text-primary-700 rounded-lg text-sm font-medium transition-colors">
            {{ form.imagePreview ? 'Cambiar imagen' : 'Subir imagen' }}
            <input type="file" accept="image/*" class="hidden" @change="onImageFile" />
          </label>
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
            <select v-model="c.component_variant_id" class="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
              <option value="" disabled>Selecciona producto / variante</option>
              <option v-for="o in componentOptions" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <input v-model.number="c.quantity" type="number" min="1" step="1" class="w-20 px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
            <button @click="form.components.splice(i, 1)" type="button" class="text-red-500 hover:text-red-700 text-sm">Quitar</button>
          </div>
          <p v-if="!form.components.length" class="text-xs text-gray-400">Sin componentes el kit quedará siempre agotado.</p>
        </div>
      </div>

      <div class="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
        <button
          @click="save(true)"
          :disabled="saving"
          class="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-600 rounded-lg text-sm font-medium transition-colors"
        >
          {{ saving ? 'Guardando...' : 'Guardar borrador' }}
        </button>
        <button
          @click="save(false)"
          :disabled="saving"
          class="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
        >
          {{ saving ? 'Guardando...' : (form.id ? 'Guardar y publicar' : 'Crear y publicar') }}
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
            <th class="px-4 py-3">Estado</th>
            <th class="px-4 py-3">Componentes</th>
            <th class="px-4 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="k in kits" :key="k.id">
            <td class="px-4 py-3">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 flex items-center justify-center">
                  <img v-if="k.image" :src="k.image" class="w-full h-full object-cover" alt="" />
                  <span v-else class="text-lg text-gray-300">🎁</span>
                </div>
                <div>
                  <div class="font-semibold text-gray-900">{{ k.name }}</div>
                  <div class="text-xs text-gray-400">{{ money(k.price) }}</div>
                </div>
              </div>
            </td>
            <td class="px-4 py-3 font-mono text-xs">{{ k.sku }}</td>
            <td class="px-4 py-3">
              <span :class="k.stock > 0 ? 'text-green-600 font-bold' : 'text-red-500'">{{ k.stock }}</span>
            </td>
            <td class="px-4 py-3">
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium" :class="k.is_active === false ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'">
                {{ k.is_active === false ? 'Borrador' : 'Activo' }}
              </span>
            </td>
            <td class="px-4 py-3 text-xs text-gray-500">
              <div v-for="c in k.components" :key="c.id">
                {{ c.quantity }} × {{ c.productName ? c.productName + ' — ' : '' }}{{ c.name || c.sku }} <span class="text-gray-300">(armables {{ c.canMake }})</span>
              </div>
            </td>
            <td class="px-4 py-3 text-right whitespace-nowrap">
              <button @click="toggleActive(k)" class="text-xs mr-3" :class="k.is_active === false ? 'text-green-600 hover:text-green-700 font-semibold' : 'text-gray-500 hover:text-gray-700'">
                {{ k.is_active === false ? 'Publicar' : 'Despublicar' }}
              </button>
              <button @click="openForm(k)" class="text-xs text-gray-500 hover:text-gray-700 mr-3">Editar</button>
              <button @click="remove(k)" class="text-xs text-red-500 hover:text-red-700">Eliminar</button>
            </td>
          </tr>
          <tr v-if="!kits.length">
            <td colspan="6" class="px-4 py-10 text-center text-gray-400">Aún no hay kits. Crea el primero con “+ Nuevo kit”.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
useSeoMeta({ title: 'Kits | PITAYA LAB' })

const kits = ref([])
const componentOptions = ref([])
const formOpen = ref(false)
const saving = ref(false)

const emptyForm = () => ({
  id: null,
  is_active: true,
  is_seasonal: false,
  name: '',
  slug: '',
  sku: '',
  price: 0,
  compareAtPrice: null,
  subtitle: '',
  description: '',
  imageData: null,
  imagePreview: '',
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

// Precio comparativa sugerido: suma del precio individual de los componentes.
// Se auto-llena mientras el usuario no haya editado el campo manualmente.
const compareAtTouched = ref(false)

const componentPriceById = computed(() => {
  const m = new Map()
  for (const o of componentOptions.value) m.set(o.id, Number(o.price) || 0)
  return m
})

const componentsTotal = computed(() =>
  form.components.reduce((sum, c) => {
    if (!c.component_variant_id) return sum
    return sum + (componentPriceById.value.get(c.component_variant_id) || 0) * (Number(c.quantity) || 1)
  }, 0)
)

watch(componentsTotal, (total) => {
  if (!compareAtTouched.value) {
    form.compareAtPrice = total > 0 ? total : null
  }
})

function useComponentsTotal() {
  form.compareAtPrice = componentsTotal.value > 0 ? componentsTotal.value : null
  compareAtTouched.value = true
}

async function loadComponents() {
  try {
    const res = await $fetch('/api/kits/components')
    componentOptions.value = res.components || []
  } catch (e) {
    console.error('Error cargando componentes:', e)
  }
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
    form.compareAtPrice = kit.compare_at_price ?? null
    compareAtTouched.value = kit.compare_at_price != null
    form.is_active = kit.is_active !== false
    form.is_seasonal = !!kit.is_seasonal
    form.subtitle = kit.subtitle || ''
    form.description = kit.description || ''
    form.imagePreview = kit.image || ''
    form.imageData = null
    form.components = (kit.components || []).map(c => ({
      component_variant_id: c.component_variant_id,
      quantity: c.quantity,
    }))
  } else {
    Object.assign(form, emptyForm())
    compareAtTouched.value = false
  }
  formOpen.value = true
}

function addComponent() {
  form.components.push({ component_variant_id: '', quantity: 1 })
}

function onImageFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    form.imageData = { name: file.name, type: file.type, data: reader.result }
    form.imagePreview = reader.result
  }
  reader.readAsDataURL(file)
  e.target.value = ''
}

async function save(draft = false) {
  if (!form.name.trim()) return alert('El nombre es obligatorio')
  if (!form.sku.trim()) {
    if (draft) form.sku = 'KIT-' + slugify(form.name).toUpperCase()
    else return alert('El SKU es obligatorio')
  }
  saving.value = true
  try {
    const payload = {
      name: form.name,
      slug: form.slug,
      sku: form.sku,
      price: form.price,
      compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
      subtitle: form.subtitle,
      description: form.description,
      is_active: !draft,
      is_seasonal: !!form.is_seasonal,
      components: form.components.filter(c => c.component_variant_id),
    }
    if (form.imageData) payload.image = form.imageData
    if (form.id) {
      await $fetch(`/api/kits/${form.id}`, { method: 'PUT', body: payload })
    } else {
      await $fetch('/api/kits', { method: 'POST', body: payload })
    }
    formOpen.value = false
    Object.assign(form, emptyForm())
    compareAtTouched.value = false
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

async function toggleActive(k) {
  const next = k.is_active === false
  try {
    await $fetch(`/api/kits/${k.id}/active`, { method: 'POST', body: { is_active: next } })
    await loadKits()
  } catch (e) {
    console.error('Error cambiando estado del kit:', e)
    alert('Error al cambiar estado: ' + (e.data?.message || e.message))
  }
}

onMounted(async () => {
  await Promise.all([loadComponents(), loadKits()])
})
</script>
