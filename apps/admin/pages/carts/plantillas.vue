<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">📧 Plantillas de correo</h1>
        <p class="text-sm text-gray-500 mt-1">
          Personaliza los correos de carrito abandonado. Usa los marcadores
          <code class="text-xs bg-gray-100 px-1 rounded">[Nombre]</code>,
          <code class="text-xs bg-gray-100 px-1 rounded">[Lista de productos del carrito]</code> y
          <code class="text-xs bg-gray-100 px-1 rounded">[TOKEN]</code>.
        </p>
      </div>
      <button
        @click="save"
        :disabled="saving"
        class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 text-white font-semibold px-5 py-2.5 rounded-xl transition-all"
      >
        {{ saving ? 'Guardando…' : '💾 Guardar plantillas' }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-center py-20">
      <div class="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
      <p class="text-gray-500">Cargando plantillas...</p>
    </div>

    <!-- Plantillas -->
    <div v-else class="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <div
        v-for="key in ['reminder', 'incentive']"
        :key="key"
        class="bg-white rounded-2xl border border-gray-200 overflow-hidden flex flex-col"
      >
        <div class="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <div>
            <h2 class="font-bold text-gray-900">{{ templates[key].name }}</h2>
          </div>
          <button
            @click="copyAll(key)"
            class="text-xs font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            {{ copiedKey === key ? '✓ Copiado' : '📋 Copiar todo' }}
          </button>
        </div>

        <div class="p-6 space-y-4 flex-1">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Asunto</label>
            <input
              v-model="templates[key].subject"
              type="text"
              class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Texto de vista previa</label>
            <input
              v-model="templates[key].preview"
              type="text"
              class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Cuerpo del correo</label>
            <textarea
              v-model="templates[key].body"
              rows="16"
              class="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none text-sm transition-all leading-relaxed font-mono"
            ></textarea>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
const loading = ref(true)
const saving = ref(false)
const copiedKey = ref('')

const templates = reactive({
  reminder: { name: '', subject: '', preview: '', body: '' },
  incentive: { name: '', subject: '', preview: '', body: '' },
})

onMounted(async () => {
  try {
    const res = await $fetch('/api/carts/templates')
    if (res?.templates) {
      templates.reminder = res.templates.reminder || templates.reminder
      templates.incentive = res.templates.incentive || templates.incentive
    }
  } catch (e) {
    console.error('Error cargando plantillas:', e)
    alert('No se pudieron cargar las plantillas.')
  } finally {
    loading.value = false
  }
})

async function save() {
  saving.value = true
  try {
    await $fetch('/api/site/config', {
      method: 'PUT',
      body: {
        entries: [{ key: 'abandoned_cart_emails', value: templates }],
      },
    })
    alert('✅ Plantillas guardadas')
  } catch (e) {
    console.error('Error guardando plantillas:', e)
    alert('Error al guardar: ' + (e?.data?.message || e?.message))
  } finally {
    saving.value = false
  }
}

async function copyAll(key) {
  const t = templates[key]
  const text = `Asunto: ${t.subject}\n\n${t.body}`
  try {
    await navigator.clipboard.writeText(text)
  } catch (e) {
    const input = document.createElement('textarea')
    input.value = text
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
  }
  copiedKey.value = key
  setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 2000)
}
</script>
