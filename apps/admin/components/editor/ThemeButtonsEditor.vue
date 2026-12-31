<template>
  <div class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
    <div class="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
      <span class="text-lg">🔘</span>
      <div>
        <h3 class="text-sm font-semibold text-gray-900">Botones</h3>
        <p class="text-xs text-gray-400">Personaliza la forma, colores y estilo de los botones principales de la tienda</p>
      </div>
    </div>

    <div class="p-6 space-y-6">
      <!-- Vista previa en vivo -->
      <div class="rounded-xl bg-gray-100 p-6 flex flex-col items-center gap-3">
        <span class="text-[11px] text-gray-400 font-medium uppercase tracking-wide">Vista previa en vivo</span>
        <div class="flex flex-wrap items-center justify-center gap-3">
          <button type="button" class="px-6 py-3 text-sm font-semibold" :style="previewStyle">
            Agregar al carrito
          </button>
          <button type="button" class="px-6 py-3 text-sm font-semibold" :style="previewStyle">
            Ir a pagar
          </button>
        </div>
      </div>

      <!-- Forma / bordes -->
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-2">Forma / bordes</label>
        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="preset in RADIUS_PRESETS"
            :key="preset.key"
            type="button"
            @click="setRadius(preset.key)"
            class="px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors"
            :class="modelValue.radius === preset.key
              ? 'border-primary-500 bg-primary-50 text-primary-700'
              : 'border-gray-200 text-gray-600 hover:border-gray-300'"
          >
            {{ preset.label }}
          </button>
        </div>
      </div>

      <!-- Colores -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Color de fondo</label>
          <div class="flex items-center gap-3">
            <input
              type="color"
              :value="modelValue.background"
              @input="setBackground($event.target.value)"
              class="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer"
            />
            <input
              type="text"
              :value="modelValue.background"
              @input="setBackground($event.target.value)"
              class="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              placeholder="#16a34a"
            />
          </div>
          <p class="text-xs text-gray-400 mt-1">Verde bosque de la marca por defecto</p>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Color de texto</label>
          <div class="flex items-center gap-3">
            <input
              type="color"
              :value="modelValue.text"
              @input="setText($event.target.value)"
              class="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer"
            />
            <input
              type="text"
              :value="modelValue.text"
              @input="setText($event.target.value)"
              class="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              placeholder="#ffffff"
            />
          </div>
          <p class="text-xs text-gray-400 mt-1">Blanco/crema por defecto</p>
        </div>
      </div>

      <!-- Estilo -->
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-2">Estilo del botón</label>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="s in STYLE_PRESETS"
            :key="s.key"
            type="button"
            @click="setStyle(s.key)"
            class="px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors"
            :class="modelValue.style === s.key
              ? 'border-primary-500 bg-primary-50 text-primary-700'
              : 'border-gray-200 text-gray-600 hover:border-gray-300'"
          >
            {{ s.label }}
          </button>
        </div>
        <p class="text-xs text-gray-400 mt-2">
          Sólido: fondo lleno · Contorno: solo borde · Suave: sombra ligera
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Object, required: true },
})

const emit = defineEmits(['update:modelValue'])

const RADIUS_PRESETS = [
  { key: 'none', label: 'Recto', css: '0px' },
  { key: 'lg', label: 'Suave', css: '0.5rem' },
  { key: 'xl', label: 'Redondeado', css: '0.75rem' },
  { key: 'full', label: 'Píldora', css: '9999px' },
]

const STYLE_PRESETS = [
  { key: 'solid', label: 'Sólido' },
  { key: 'outline', label: 'Contorno' },
  { key: 'soft', label: 'Suave' },
]

function setRadius(key) {
  emit('update:modelValue', { ...props.modelValue, radius: key })
}

function setBackground(value) {
  emit('update:modelValue', { ...props.modelValue, background: value })
}

function setText(value) {
  emit('update:modelValue', { ...props.modelValue, text: value })
}

function setStyle(key) {
  emit('update:modelValue', { ...props.modelValue, style: key })
}

// Convierte un HEX (#rrggbb o #rgb) a rgba con el alpha indicado.
function withAlpha(hex, alpha) {
  const h = String(hex || '').replace('#', '').trim()
  if (h.length === 6) {
    const r = parseInt(h.slice(0, 2), 16)
    const g = parseInt(h.slice(2, 4), 16)
    const b = parseInt(h.slice(4, 6), 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }
  if (h.length === 3) {
    const r = parseInt(h[0] + h[0], 16)
    const g = parseInt(h[1] + h[1], 16)
    const b = parseInt(h[2] + h[2], 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }
  return `rgba(22, 163, 74, ${alpha})`
}

const previewStyle = computed(() => {
  const preset = RADIUS_PRESETS.find((p) => p.key === props.modelValue.radius) || RADIUS_PRESETS[2]
  const bg = props.modelValue.background || '#16a34a'
  const text = props.modelValue.text || '#ffffff'
  const style = props.modelValue.style || 'solid'

  const base = {
    borderRadius: preset.css,
    backgroundColor: bg,
    color: text,
    border: '1px solid transparent',
  }

  if (style === 'outline') {
    return { ...base, backgroundColor: 'transparent', color: bg, border: `1px solid ${bg}` }
  }
  if (style === 'soft') {
    return { ...base, boxShadow: `0 10px 15px -3px ${withAlpha(bg, 0.35)}` }
  }
  return base
})
</script>
