<template>
  <section
    class="relative overflow-hidden"
    @mouseenter="pauseCarousel"
    @mouseleave="resumeCarousel"
    @focusin="pauseCarousel"
    @focusout="resumeCarousel"
  >
    <!-- ============================================================
         CARRUSEL — ESCRITORIO (md+): full-bleed con velo marfil y texto café
         ============================================================ -->
    <div v-if="isCarousel" class="hidden md:block relative min-h-[85vh] overflow-hidden">
      <div
        v-for="(slide, i) in carouselSlides"
        :key="'d' + i"
        class="absolute inset-0 transition-opacity duration-1000"
        :class="i === currentSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'"
        :aria-hidden="i === currentSlide ? 'false' : 'true'"
      >
        <!-- Imagen ancha de fondo (AVIF srcset + fallback JPG) -->
        <picture class="absolute inset-0 block">
          <source
            v-if="avifSrcset(slide.image, DESKTOP_AVIF_WIDTHS)"
            type="image/avif"
            :srcset="avifSrcset(slide.image, DESKTOP_AVIF_WIDTHS)"
            sizes="100vw"
          />
          <img
            :src="slide.image"
            :alt="slide.alt || slide.title || 'Lámina ' + (i + 1)"
            :fetchpriority="i === 0 ? 'high' : undefined"
            :loading="i === 0 ? 'eager' : 'lazy'"
            decoding="async"
            class="w-full h-full object-cover object-center"
          />
        </picture>

        <!-- Velo de legibilidad: gradiente configurado en el editor del sitio -->
        <div
          v-if="overlay_enabled"
          class="absolute inset-0"
          :class="overlayClass"
          aria-hidden="true"
        ></div>

        <!-- Texto de la lámina, alineado a la izquierda -->
        <div class="absolute inset-0 flex items-center">
          <div class="relative max-w-7xl mx-auto px-6 lg:px-8 w-full">
            <div class="max-w-2xl text-left">
              <span
                v-if="slide.title || slide.subtitle"
                class="block w-12 h-[3px] bg-[#C9A227] mb-5"
                aria-hidden="true"
              ></span>
              <h1
                v-if="slide.title"
                class="font-serif font-bold text-4xl md:text-6xl leading-tight mb-5"
                :class="slideTitleClass"
              >
                {{ slide.title }}
              </h1>
              <p
                v-if="slide.subtitle"
                class="font-sans text-lg md:text-xl leading-relaxed mb-8 max-w-xl"
                :class="slideSubtitleClass"
              >
                {{ slide.subtitle }}
              </p>

              <NuxtLink
                v-if="slide.cta_text && isInternal(slide.cta_link)"
                :to="slide.cta_link"
                class="inline-flex items-center gap-2 px-8 py-4 rounded-full font-sans text-base font-semibold transition-all hover:bg-[#C9A227] hover:text-[#2F221B] hover:shadow-xl"
                :class="slideCtaClass"
              >
                {{ slide.cta_text }}
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                </svg>
              </NuxtLink>
              <a
                v-else-if="slide.cta_text && isExternal(slide.cta_link)"
                :href="slide.cta_link"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-2 px-8 py-4 rounded-full font-sans text-base font-semibold transition-all hover:bg-[#C9A227] hover:text-[#2F221B] hover:shadow-xl"
                :class="slideCtaClass"
              >
                {{ slide.cta_text }}
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- Degradado inferior sutil para legibilidad de los indicadores -->
      <div
        v-if="carouselSlides.length > 1"
        class="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/25 to-transparent"
        aria-hidden="true"
      ></div>

      <!-- Flechas (escritorio) -->
      <template v-if="carouselSlides.length > 1">
        <button
          type="button"
          @click="prevSlide"
          class="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/70 hover:bg-white text-[#2F221B] border border-black/10 shadow-md items-center justify-center backdrop-blur-sm transition-colors hidden md:flex"
          aria-label="Lámina anterior"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
          </svg>
        </button>
        <button
          type="button"
          @click="nextSlide"
          class="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/70 hover:bg-white text-[#2F221B] border border-black/10 shadow-md items-center justify-center backdrop-blur-sm transition-colors hidden md:flex"
          aria-label="Lámina siguiente"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
          </svg>
        </button>
      </template>

      <!-- Indicadores (puntos) -->
      <div
        v-if="carouselSlides.length > 1"
        class="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2.5 z-20"
      >
        <button
          v-for="(s, i) in carouselSlides"
          :key="'dot' + i"
          type="button"
          @click="goToSlide(i)"
          class="h-2 rounded-full transition-all"
          :class="i === currentSlide ? 'w-7 bg-[#C9A227]' : 'w-2 bg-[#2F221B]/30 hover:bg-[#2F221B]/55'"
          :aria-label="'Ir a la lámina ' + (i + 1)"
        ></button>
      </div>
    </div>

    <!-- ============================================================
         CARRUSEL — MÓVIL (< md): texto sobrepuesto sobre imagen cuadrada
         ============================================================ -->
    <div
      v-if="isCarousel"
      class="md:hidden relative bg-[#FAF8F5] overflow-hidden"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div
        v-for="(slide, i) in carouselSlides"
        :key="'m' + i"
        class="transition-opacity duration-700"
        :class="i === currentSlide ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'"
        :aria-hidden="i === currentSlide ? 'false' : 'true'"
      >
        <!-- Imagen móvil 1:1 (cuadrada): hero más compacto, producto visible -->
        <div class="relative w-full aspect-square bg-earth-100">
          <picture class="absolute inset-0 block">
            <source
              v-if="avifSrcset(mobileImage(slide), MOBILE_AVIF_WIDTHS)"
              type="image/avif"
              :srcset="avifSrcset(mobileImage(slide), MOBILE_AVIF_WIDTHS)"
              sizes="100vw"
            />
            <img
              :src="mobileImage(slide)"
              :alt="slide.alt || slide.title || 'Lámina ' + (i + 1)"
              :fetchpriority="i === 0 ? 'high' : undefined"
              :loading="i === 0 ? 'eager' : 'lazy'"
              decoding="async"
              class="w-full h-full object-cover object-center"
            />
          </picture>

          <!-- Velo de legibilidad: gradiente configurado en el editor del sitio -->
          <div
            v-if="overlay_enabled"
            class="absolute inset-0"
            :class="overlayClass"
            aria-hidden="true"
          ></div>

          <!-- Texto sobrepuesto, anclado abajo -->
          <div class="absolute inset-x-0 bottom-0 px-5 pb-7 sm:px-8 text-left">
            <span
              v-if="slide.title || slide.subtitle"
              class="block w-10 h-[3px] bg-[#C9A227] mb-3"
              aria-hidden="true"
            ></span>
            <h1
              v-if="slide.title"
              class="font-serif font-bold text-3xl leading-tight mb-2"
              :class="slideTitleClass"
            >
              {{ slide.title }}
            </h1>
            <p
              v-if="slide.subtitle"
              class="font-sans text-base leading-relaxed mb-4"
              :class="slideSubtitleClass"
            >
              {{ slide.subtitle }}
            </p>

            <NuxtLink
              v-if="slide.cta_text && isInternal(slide.cta_link)"
              :to="slide.cta_link"
              class="inline-flex items-center gap-2 px-7 py-3.5 rounded-full font-sans text-sm font-semibold transition-colors active:bg-[#C9A227] active:text-[#2F221B]"
              :class="slideCtaClass"
            >
              {{ slide.cta_text }}
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
              </svg>
            </NuxtLink>
            <a
              v-else-if="slide.cta_text && isExternal(slide.cta_link)"
              :href="slide.cta_link"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-2 px-7 py-3.5 rounded-full font-sans text-sm font-semibold transition-colors active:bg-[#C9A227] active:text-[#2F221B]"
              :class="slideCtaClass"
            >
              {{ slide.cta_text }}
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
              </svg>
            </a>
          </div>
        </div>
      </div>

      <!-- Indicadores (puntos) — móvil -->
      <div
        v-if="carouselSlides.length > 1"
        class="absolute top-3 inset-x-0 flex justify-center gap-2 z-20"
      >
        <button
          v-for="(s, i) in carouselSlides"
          :key="'mdot' + i"
          type="button"
          @click="goToSlide(i)"
          class="p-1 -m-1 rounded-full"
          :aria-label="'Ir a la lámina ' + (i + 1)"
        >
          <span
            class="block h-2 rounded-full transition-all"
            :class="i === currentSlide ? 'w-6 bg-[#C9A227]' : 'w-2 bg-[#2F221B]/40'"
          ></span>
        </button>
      </div>
    </div>

    <!-- ============================================================
         MEDIA NO CARRUSEL (video / imagen / color)
         ============================================================ -->
    <div v-else class="relative min-h-[85vh] flex items-center overflow-hidden" :class="bgClasses">
      <div v-if="hasBackgroundMedia" class="absolute inset-0 w-full h-full">
        <!-- Video de fondo -->
        <video
          v-if="resolvedMediaType === 'video'"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
          :poster="poster"
          class="w-full h-full object-cover"
        >
          <source :src="mediaUrl" type="video/mp4" />
        </video>
        <!-- Imagen de fondo -->
        <picture
          v-else-if="(mediaUrl || mediaUrlMobile) && resolvedMediaType === 'image'"
          class="w-full h-full block"
        >
          <source
            v-if="mediaUrlMobile"
            media="(min-width: 1024px)"
            :srcset="optimizedDesktop"
          />
          <img
            :src="optimizedMobile || optimizedDesktop"
            :alt="title"
            class="w-full h-full object-cover"
            fetchpriority="high"
            decoding="async"
          />
        </picture>
        <!-- Overlay / gradiente de legibilidad -->
        <div v-if="overlay_enabled" class="absolute inset-0" :class="overlayClass"></div>
      </div>

      <!-- Contenido compartido (título/subtítulo/CTA) -->
      <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full" :class="contentAlignmentClass">
        <div :class="contentMaxWidthClass">
          <div
            v-if="badge"
            :class="['inline-flex items-center rounded-full text-sm font-medium mb-6', badgeClass]"
          >
            <span v-if="show_badge_dot" class="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></span>
            {{ badge }}
          </div>

          <h1 :class="titleClass">
            {{ title }}
          </h1>

          <p :class="subtitleClass">
            {{ subtitle }}
          </p>

          <div class="flex flex-wrap gap-4" :class="ctaAlignClass">
            <NuxtLink
              v-if="cta_text"
              :to="cta_link"
              :class="primaryCtaClass"
            >
              {{ cta_text }}
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
              </svg>
            </NuxtLink>

            <a
              v-if="cta_secondary_text"
              :href="cta_secondary_link"
              :target="isExternal(cta_secondary_link) ? '_blank' : undefined"
              :rel="isExternal(cta_secondary_link) ? 'noopener noreferrer' : undefined"
              :class="secondaryCtaClass"
            >
              {{ cta_secondary_text }}
            </a>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  // Textos (el padre/editor decide los defaults)
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  badge: { type: String, default: '' },
  cta_text: { type: String, default: '' },
  cta_link: { type: String, default: '/catalog' },
  cta_secondary_text: { type: String, default: '' },
  cta_secondary_link: { type: String, default: '' },

  // Media de fondo ('none' por defecto para NO heredar el video de la portada)
  media_type: { type: String, default: 'none' },
  media_url: { type: String, default: '' },
  media_url_mobile: { type: String, default: '' },
  poster: { type: String, default: '' },
  slides: { type: Array, default: () => [] },

  // Fondo de color sólido / degradado (cuando no hay media)
  bg_color: { type: String, default: 'bg-gradient-to-br from-earth-900 via-primary-900 to-earth-900' },

  // Overlay de legibilidad (desactivable con '' o 'none')
  overlay_gradient: { type: String, default: 'bg-gradient-to-r from-earth-950/70 via-earth-950/50 to-transparent' },

  // Alineación del contenido
  text_align: { type: String, default: 'left' },
  content_max_width: { type: String, default: 'max-w-3xl' },

  // Estilos de texto / CTAs
  badge_style: { type: String, default: 'bg-white/20 backdrop-blur-sm border border-white/10 text-white' },
  title_style: { type: String, default: 'text-4xl md:text-6xl lg:text-7xl' },
  subtitle_style: { type: String, default: 'text-lg md:text-xl' },
  subtitle_color: { type: String, default: 'text-white/80' },
  primary_cta_style: { type: String, default: 'bg-primary-500 hover:bg-primary-600 text-white hover:shadow-primary-500/30' },
  secondary_cta_style: { type: String, default: 'bg-white/10 backdrop-blur-sm border border-white/30 hover:bg-white/20 text-white' },
  show_badge_dot: { type: Boolean, default: true },
})

// ============================================================
// Estado del carrusel
// ============================================================
const currentSlide = ref(0)
const paused = ref(false)
const prefersReducedMotion = ref(false)
let carouselTimer = null

// Láminas válidas (deben tener al menos una imagen). Se tolera que las slides
// antiguas solo tengan `link`; se usa `cta_link || link` en el render.
const carouselSlides = computed(() =>
  (props.slides || []).filter((s) => s && (s.image || s.image_mobile || s.link))
)

const isCarousel = computed(() =>
  resolvedMediaType.value === 'carousel' && carouselSlides.value.length > 0
)

// ============================================================
// Clases condicionales (modos no carrusel)
// ============================================================
const hasBackgroundMedia = computed(() => {
  if (props.media_type === 'none') return false
  if (props.media_type === 'carousel') return Array.isArray(props.slides) && props.slides.length > 0
  return Boolean(props.media_url || props.media_url_mobile)
})

const bgClasses = computed(() => (!hasBackgroundMedia.value ? props.bg_color : ''))
const overlay_enabled = computed(() => {
  if (!hasBackgroundMedia.value) return false
  const g = props.overlay_gradient
  return Boolean(g) && g !== 'none'
})
const overlayClass = computed(() => (overlay_enabled.value ? props.overlay_gradient : ''))

// El velo configurado puede ser claro (marfil/blanco) u oscuro. Las láminas del
// carrusel adaptan el color del texto para contrastar con el velo activo, en
// lugar de asumir siempre el velo marfil como antes.
const overlayIsLight = computed(() => {
  const g = (props.overlay_gradient || '').toLowerCase()
  if (!g || g === 'none') return false
  // Colores claros: blanco, marfil de marca o escalas bajas del tema.
  if (/white|\[#faf8f5\]/.test(g)) return true
  return /\bearth-(50|100|200|300)\b/.test(g)
    || /\bprimary-(50|100|200)\b/.test(g)
    || /\bamber-(50|100|200)\b/.test(g)
})

// Clases literales (no construidas en runtime) para que Tailwind las conserve.
const slideTitleClass = computed(() => (overlayIsLight.value ? 'text-[#2F221B]' : 'text-[#FAF8F5]'))
const slideSubtitleClass = computed(() => (overlayIsLight.value ? 'text-[#2F221B]/80' : 'text-[#FAF8F5]/85'))
const slideCtaClass = computed(() => (overlayIsLight.value ? 'bg-[#2F221B] text-[#FAF8F5]' : 'bg-[#FAF8F5] text-[#2F221B]'))

const contentAlignmentClass = computed(() => (props.text_align === 'center' ? 'text-center' : ''))
const contentMaxWidthClass = computed(() => (props.text_align === 'center' ? `mx-auto ${props.content_max_width}` : props.content_max_width))
const ctaAlignClass = computed(() => (props.text_align === 'center' ? 'justify-center' : ''))

const badgeClass = computed(() => `inline-flex items-center gap-2 px-4 py-2 ${props.badge_style}`)
const titleClass = computed(() => `font-serif font-bold text-white leading-tight mb-6 ${props.title_style}`)
const subtitleClass = computed(() => `leading-relaxed mb-10 max-w-2xl drop-shadow-lg ${props.subtitle_style} ${props.subtitle_color}`)
const primaryCtaClass = computed(() => `inline-flex items-center gap-2 px-8 py-4 rounded-full text-base font-semibold transition-all hover:shadow-xl ${props.primary_cta_style}`)
const secondaryCtaClass = computed(() => `inline-flex items-center gap-2 px-8 py-4 rounded-full text-base font-semibold transition-all ${props.secondary_cta_style}`)

// ============================================================
// Resolución del tipo de media real
// ============================================================
const resolvedMediaType = computed(() => {
  if (props.media_type === 'none') return 'none'
  if (props.media_type === 'carousel') return 'carousel'
  const url = props.media_url || props.media_url_mobile
  if (!url) return 'none'
  return inferType(url)
})

const mediaUrl = computed(() => props.media_url || '')
const mediaUrlMobile = computed(() => props.media_url_mobile || '')
const poster = computed(() => props.poster || '')

const optimizedDesktop = computed(() =>
  useOptimizedImage(props.media_url, { width: 1920, quality: 80 })
)
const optimizedMobile = computed(() =>
  useOptimizedImage(props.media_url_mobile, { width: 800, quality: 80 })
)

function inferType(url) {
  const ext = (url || '').split('?')[0].split('.').pop()?.toLowerCase()
  return ['mp4', 'webm', 'mov'].includes(ext) ? 'video' : 'image'
}

// ============================================================
// Helpers de enlaces e imágenes
// ============================================================
function isExternal(link) {
  return /^https?:\/\//i.test(link || '')
}
function isInternal(link) {
  return Boolean(link) && !isExternal(link)
}

// Variantes AVIF generadas junto al JPG original con sufijo -{ancho}.avif.
const DESKTOP_AVIF_WIDTHS = [800, 1600, 1920]
const MOBILE_AVIF_WIDTHS = [400, 800, 1080]
function avifSrcset(image, widths = DESKTOP_AVIF_WIDTHS) {
  if (!image || !/^\/images\/.+\.(jpe?g|png)$/i.test(image)) return ''
  const base = image.replace(/\.(jpe?g|png)$/i, '')
  return widths.map((w) => `${base}-${w}.avif ${w}w`).join(', ')
}

// Imagen usada en el bloque móvil: la vertical 4:5 si existe, si no la ancha.
function mobileImage(slide) {
  return slide.image_mobile || slide.image || ''
}

// ============================================================
// Navegación del carrusel
// ============================================================
function goToSlide(i) {
  const n = carouselSlides.value.length
  if (!n) return
  currentSlide.value = (i + n) % n
  startCarousel()
}
function nextSlide() {
  goToSlide(currentSlide.value + 1)
}
function prevSlide() {
  goToSlide(currentSlide.value - 1)
}

function startCarousel() {
  stopCarousel()
  if (carouselSlides.value.length > 1 && !prefersReducedMotion.value) {
    carouselTimer = setInterval(() => {
      if (!paused.value) nextSlide()
    }, 5000)
  }
}
function stopCarousel() {
  if (carouselTimer) {
    clearInterval(carouselTimer)
    carouselTimer = null
  }
}
function pauseCarousel() {
  paused.value = true
}
function resumeCarousel() {
  paused.value = false
}

// Swipe táctil en móvil
let touchStartX = 0
let touchStartY = 0
function onTouchStart(e) {
  const t = e.changedTouches?.[0]
  if (!t) return
  touchStartX = t.clientX
  touchStartY = t.clientY
}
function onTouchEnd(e) {
  const t = e.changedTouches?.[0]
  if (!t) return
  const dx = t.clientX - touchStartX
  const dy = t.clientY - touchStartY
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) nextSlide()
    else prevSlide()
  }
}

// ============================================================
// Ciclo de vida del carrusel
// ============================================================
watch(
  carouselSlides,
  (val) => {
    if (val && val.length) {
      if (currentSlide.value >= val.length) currentSlide.value = 0
      startCarousel()
    } else {
      stopCarousel()
    }
  },
  { immediate: true }
)

watch(prefersReducedMotion, (reduced) => {
  if (reduced) stopCarousel()
  else startCarousel()
})

let reducedMotionQuery = null
let reducedMotionHandler = null
onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    prefersReducedMotion.value = reducedMotionQuery.matches
    reducedMotionHandler = (e) => {
      prefersReducedMotion.value = e.matches
    }
    if (reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener('change', reducedMotionHandler)
    } else if (reducedMotionQuery.addListener) {
      reducedMotionQuery.addListener(reducedMotionHandler)
    }
  }
})

onBeforeUnmount(() => {
  stopCarousel()
  if (reducedMotionQuery && reducedMotionHandler) {
    if (reducedMotionQuery.removeEventListener) {
      reducedMotionQuery.removeEventListener('change', reducedMotionHandler)
    } else if (reducedMotionQuery.removeListener) {
      reducedMotionQuery.removeListener(reducedMotionHandler)
    }
  }
})
</script>
