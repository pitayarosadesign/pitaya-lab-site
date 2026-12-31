<template>
  <div class="space-y-6">
    <HeaderEditor :model="model" />

    <!-- Vigencia del programa -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <div class="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
        <span class="text-2xl">📅</span>
        <div>
          <h3 class="text-lg font-bold text-gray-900">Vigencia del programa</h3>
          <p class="text-sm text-gray-500">Aviso que aparece bajo la descripción del encabezado (déjalo vacío para ocultarlo).</p>
        </div>
      </div>
      <div class="p-6">
        <input
          v-model="model.header.validity"
          type="text"
          placeholder="Programa vigente a partir del 01 de enero de 2027."
          class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm"
        />
      </div>
    </div>

    <!-- Bloque "Abre tu enlace personal" -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <div class="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
        <span class="text-2xl">🔗</span>
        <div>
          <h3 class="text-lg font-bold text-gray-900">Bloque sin enlace personal</h3>
          <p class="text-sm text-gray-500">Lo que ve un visitante que entra a /lealtad sin su enlace del correo.</p>
        </div>
      </div>
      <div class="p-6 space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Emoji</label>
            <input v-model="model.access.emoji" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
            <input v-model="model.access.title" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto</label>
          <textarea v-model="model.access.description" rows="3" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Nota <span class="text-gray-400 text-xs">(opcional)</span></label>
          <textarea v-model="model.access.note" rows="2" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Texto del botón</label>
            <input v-model="model.access.ctaLabel" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Enlace del botón</label>
            <input v-model="model.access.ctaUrl" type="text" placeholder="/catalog" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
        </div>
      </div>
    </div>

    <!-- Cómo funciona -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <div class="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
        <span class="text-2xl">🎁</span>
        <div>
          <h3 class="text-lg font-bold text-gray-900">Cómo funciona</h3>
          <p class="text-sm text-gray-500">Lista de pasos que se muestra al final de la página.</p>
        </div>
      </div>
      <div class="p-6 space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título de la sección <span class="text-gray-400 text-xs">(opcional)</span></label>
          <input v-model="model.howItWorks.title" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>

        <div class="space-y-3">
          <div
            v-for="(step, index) in model.howItWorks.steps"
            :key="index"
            class="rounded-xl border border-gray-200 p-4"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-semibold text-gray-500">Paso {{ index + 1 }}</span>
              <button
                @click="model.howItWorks.steps.splice(index, 1)"
                class="text-xs text-red-400 hover:text-red-600"
              >✕ Quitar</button>
            </div>
            <input
              v-model="step.title"
              type="text"
              placeholder="Título del paso"
              class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm"
            />
            <textarea
              v-model="step.description"
              rows="2"
              placeholder="Descripción del paso"
              class="mt-2 w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm"
            />
          </div>
        </div>

        <button @click="addStep" class="text-sm text-primary-600 hover:text-primary-700 font-medium">+ Agregar paso</button>
        <p class="text-xs text-gray-400">
          Puedes usar <code class="bg-gray-100 px-1 rounded">{mxn_per_point}</code> para mostrar el valor actual (p. ej. «$10 MXN»).
        </p>
      </div>
    </div>

    <!-- Recompensas -->
    <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      <div class="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
        <span class="text-2xl">🏷️</span>
        <div>
          <h3 class="text-lg font-bold text-gray-900">Sección de recompensas</h3>
          <p class="text-sm text-gray-500">Títulos que acompañan a la lista de cupones (los cupones se editan en Lealtad).</p>
        </div>
      </div>
      <div class="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="model.rewards.title" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto</label>
          <input v-model="model.rewards.description" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto cuando no hay recompensas</label>
          <input v-model="model.rewards.emptyText" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>
      </div>
    </div>

    <!-- Aún no tienes puntos -->
    <div class="bg-white rounded-2xl border border-gray-100 overflow-hidden">
      <div class="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
        <span class="text-2xl">🍇</span>
        <div>
          <h3 class="text-lg font-bold text-gray-900">Bloque "Aún no tienes puntos"</h3>
          <p class="text-sm text-gray-500">Se muestra cuando el cliente abre su enlace pero todavía no acumula puntos.</p>
        </div>
      </div>
      <div class="p-6 space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Emoji</label>
            <input v-model="model.noPoints.emoji" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
            <input v-model="model.noPoints.title" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto</label>
          <textarea v-model="model.noPoints.description" rows="2" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Texto del botón</label>
            <input v-model="model.noPoints.ctaLabel" type="text" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Enlace del botón</label>
            <input v-model="model.noPoints.ctaUrl" type="text" placeholder="/catalog" class="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-primary-400 outline-none transition-all text-sm" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
const model = defineModel({ type: Object, required: true })

// Garantiza la estructura para registros guardados antes de que existiera
// algún bloque (o si faltan campos por edición manual de site_config).
if (!model.value.access) {
  model.value.access = { emoji: '🔗', title: 'Abre tu enlace personal', description: '', note: '', ctaLabel: 'Ver fragancias', ctaUrl: '/catalog' }
}
if (!model.value.howItWorks) {
  model.value.howItWorks = { title: 'Cómo funciona', steps: [] }
}
if (!Array.isArray(model.value.howItWorks.steps)) model.value.howItWorks.steps = []
if (!model.value.rewards) {
  model.value.rewards = { title: 'Cupones exclusivos', description: '', emptyText: '' }
}
if (!model.value.noPoints) {
  model.value.noPoints = { emoji: '🍇', title: '', description: '', ctaLabel: 'Ver fragancias', ctaUrl: '/catalog' }
}

function addStep() {
  model.value.howItWorks.steps.push({ title: '', description: '' })
}
</script>
