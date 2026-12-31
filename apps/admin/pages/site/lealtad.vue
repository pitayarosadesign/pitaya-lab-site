<template>
  <div class="max-w-4xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold text-gray-900">🌐 Editor del Sitio Web</h1>
      <a :href="storeUrl + '/lealtad'" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-primary-600 transition-colors">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
        </svg>
        Ver página
      </a>
    </div>

    <EditorPageTabs active="lealtad" />

    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-lg font-semibold text-gray-900">🎁 Página de Lealtad</h2>
        <p class="text-sm text-gray-400 mt-0.5">Edita los textos visibles de la página pública de puntos</p>
      </div>
      <button
        @click="handleSave"
        class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        :disabled="saving"
      >
        {{ saving ? 'Guardando...' : 'Guardar Cambios' }}
      </button>
    </div>

    <EditorLoyaltyPageEditor v-model="config" />
  </div>
</template>

<script setup>
const supabase = useSupabase()
const runtime = useRuntimeConfig()
const storeUrl = runtime.public.storeUrl
const saving = ref(false)

const config = reactive({
  header: {
    badge: 'Pitaya Lab · Lealtad',
    title: 'Tus puntos,',
    highlight: 'tu recompensa',
    description: 'Acumula puntos en cada compra y cámbialos por cupones exclusivos para tus siguientes pedidos.',
    validity: 'Programa vigente a partir del 01 de enero de 2027.',
  },
  access: {
    emoji: '🔗',
    title: 'Abre tu enlace personal',
    description: 'Para ver tus puntos y canjearlos, entra desde el botón «Ver mis puntos» que viene en el correo de confirmación de tu último pedido.',
    note: 'Ese enlace es personal y caduca a los 180 días; cada compra te manda uno nuevo.',
    ctaLabel: 'Ver fragancias',
    ctaUrl: '/catalog',
  },
  howItWorks: {
    title: 'Cómo funciona',
    steps: [
      { title: 'Compra con tu correo', description: 'Cada pedido pagado suma puntos automáticamente.' },
      { title: 'Acumula', description: '1 punto por cada ${mxn_per_point} MXN de tu compra.' },
      { title: 'Canjea', description: 'Recibe un cupón exclusivo de un solo uso.' },
    ],
  },
  rewards: {
    title: 'Cupones exclusivos',
    description: 'Canjea tus puntos por estos descuentos.',
    emptyText: 'Pronto tendremos recompensas disponibles.',
  },
  noPoints: {
    emoji: '🍇',
    title: 'Aún no tienes puntos acumulados',
    description: 'Tus puntos aparecerán aquí en cuanto se acredite tu primer pedido pagado.',
    ctaLabel: 'Ver fragancias',
    ctaUrl: '/catalog',
  },
})

async function loadConfig() {
  try {
    const { data, error } = await supabase.from('site_config').select('*').eq('key', 'loyalty_page').maybeSingle()
    if (error) throw error
    if (data?.value) {
      if (data.value.header) Object.assign(config.header, data.value.header)
      if (data.value.access) Object.assign(config.access, data.value.access)
      if (data.value.howItWorks) Object.assign(config.howItWorks, data.value.howItWorks)
      if (data.value.rewards) Object.assign(config.rewards, data.value.rewards)
      if (data.value.noPoints) Object.assign(config.noPoints, data.value.noPoints)
    }
  } catch (e) {
    console.error('Error cargando config de Lealtad:', e)
  }
}

async function handleSave() {
  saving.value = true
  try {
    await $fetch('/api/site/config', {
      method: 'PUT',
      body: { entries: [{ key: 'loyalty_page', value: { ...config } }] },
    })
    alert('✅ Cambios guardados correctamente')
  } catch (e) {
    console.error('Error guardando:', e)
    alert('Error al guardar: ' + e.message)
  } finally {
    saving.value = false
  }
}

onMounted(loadConfig)
</script>
