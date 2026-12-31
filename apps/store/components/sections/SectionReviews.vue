<template>
  <section v-if="reviews.length" class="py-20 bg-white overflow-hidden">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="text-center mb-12">
        <span class="text-amber-600 font-semibold text-sm uppercase tracking-wider">Reseñas</span>
        <h2 class="text-3xl md:text-4xl font-serif font-bold text-earth-900 mt-2 mb-4">
          {{ content.title || 'Lo que dicen nuestros clientes' }}
        </h2>
        <p v-if="content.subtitle" class="text-earth-600 max-w-2xl mx-auto">
          {{ content.subtitle }}
        </p>
      </div>
    </div>

    <!-- Cintilla animada de reseñas aprobadas -->
    <div class="marquee">
      <div class="marquee-track">
        <div
          v-for="copy in 2"
          :key="copy"
          class="marquee-group"
          :aria-hidden="copy === 2 ? 'true' : undefined"
        >
          <article
            v-for="(review, index) in reviews"
            :key="`${copy}-${index}`"
            class="review-card bg-white rounded-2xl border border-earth-100 shadow-sm overflow-hidden flex flex-col whitespace-normal"
          >
            <div class="p-6 flex flex-col flex-1 min-h-0">
              <div class="flex items-center gap-1 mb-3 flex-shrink-0">
                <svg v-for="n in 5" :key="n" class="w-4 h-4" :class="n <= review.rating ? 'text-amber-400' : 'text-earth-200'" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                </svg>
                <span class="text-xs text-earth-400 ml-1">{{ review.rating }}.0</span>
              </div>

              <p
                class="text-earth-600 text-sm leading-relaxed mb-4 whitespace-normal break-words line-clamp-4"
                :title="review.text"
              >
                "{{ truncateReview(review.text) }}"
              </p>

              <div class="mt-auto flex items-center gap-3 pt-4 border-t border-earth-100 flex-shrink-0">
                <div class="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-primary-100 to-amber-100 flex items-center justify-center text-primary-700 font-bold text-sm flex-shrink-0">
                  <img
                    v-if="review.image"
                    :src="useOptimizedImage(review.image, { width: 80, quality: 80 })"
                    :alt="`Foto de ${review.author}`"
                    class="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <span v-else>{{ (review.author || '?').charAt(0) }}</span>
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-earth-800 truncate">{{ review.author }}</p>
                  <p v-if="review.product" class="text-xs text-earth-400 truncate">{{ review.product }}</p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  content: { type: Object, default: () => ({}) },
  settings: { type: Object, default: () => ({}) },
})

// Cliente Supabase público (anon). Con RLS solo lee las reseñas aprobadas.
const supabase = useNuxtApp().$supabase

const reviews = ref([])
const loaded = ref(false)

// Carga las reseñas APROBADAS desde la tabla `reviews`.
// Única fuente de verdad: ya no se combina con reseñas manuales del editor.
async function loadReviews() {
  if (loaded.value || !supabase) return
  loaded.value = true
  try {
    const { data } = await supabase
      .from('reviews')
      .select('name, product, rating, comment, image_url, created_at')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(12)

    if (data && data.length) {
      reviews.value = data.map(r => ({
        author: r.name,
        product: r.product,
        rating: r.rating,
        text: r.comment,
        image: r.image_url,
        created_at: r.created_at,
      }))
    }
  } catch (e) {
    console.warn('Error cargando reseñas aprobadas:', e.message)
  }
}

// Recorta el comentario para que las tarjetas sean uniformes. El texto
// completo se muestra en el tooltip del atributo title.
function truncateReview(text) {
  const clean = (text || '').trim()
  if (clean.length <= 160) return clean
  const cut = clean.slice(0, 160)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut).trimEnd() + '…'
}

onMounted(loadReviews)
</script>

<style scoped>
.marquee {
  overflow: hidden;
}

.marquee-track {
  display: flex;
  width: max-content;
  animation: marquee 25s linear infinite;
}

.marquee:hover .marquee-track {
  animation-play-state: paused;
}

.marquee-group {
  display: flex;
  gap: 1.5rem;
  padding-right: 1.5rem;
}

.review-card {
  flex-shrink: 0;
  width: 340px;
  height: 250px;
}

@keyframes marquee {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .marquee {
    overflow-x: auto;
  }
  .marquee-track {
    animation: none;
    width: auto;
  }
  .marquee-group[aria-hidden='true'] {
    display: none;
  }
}
</style>
