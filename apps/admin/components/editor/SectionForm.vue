<template>
  <div class="space-y-4">
    <!-- Título de la sección (para el admin) -->
    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Nombre de la sección</label>
      <input
        v-model="section.title"
        type="text"
        class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
        placeholder="Nombre descriptivo"
      />
    </div>

    <!-- Formularios por tipo -->
    <div v-if="section.type === 'hero'">
      <!-- Vista previa en vivo del hero -->
      <div class="mb-4 rounded-xl overflow-hidden border border-gray-200 bg-gray-900 relative" style="aspect-ratio: 16/9;">
        <!-- Video -->
        <video
          v-if="heroPreviewType === 'video' && section.content.media_url"
          :src="resolvePreviewSrc(section.content.media_url)"
          :poster="resolvePreviewSrc(section.content.poster_url) || undefined"
          autoplay
          muted
          loop
          playsinline
          class="w-full h-full object-cover"
        ></video>
        <!-- Imagen -->
        <img
          :key="section.content.media_url || section.content.media_url_mobile"
          v-else-if="heroPreviewType === 'image' && (section.content.media_url || section.content.media_url_mobile) && !heroPreviewFailed"
          :src="resolvePreviewSrc(section.content.media_url || section.content.media_url_mobile)"
          alt="Vista previa del hero"
          data-hero-bg
          class="w-full h-full object-cover"
          @error="onPreviewImgError($event)"
        />
        <div
          v-else-if="heroPreviewType === 'image' && (section.content.media_url || section.content.media_url_mobile) && heroPreviewFailed"
          class="w-full h-full flex flex-col items-center justify-center gap-2 bg-red-50 text-red-500"
        >
          <span class="text-3xl">⚠️</span>
          <span class="text-xs px-4 text-center">No se pudo cargar la imagen. Revisa que la URL sea pública.</span>
        </div>
        <!-- Carrusel -->
        <div v-else-if="heroPreviewType === 'carousel' && heroPreviewSlides.length" class="w-full h-full">
          <img
            v-for="(slide, i) in heroPreviewSlides"
            :key="i"
            :src="resolvePreviewSrc(slide.image || slide.image_mobile || slide.media_url)"
            :alt="'Slide ' + (i + 1)"
            class="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
            :class="i === heroPreviewSlide ? 'opacity-100' : 'opacity-0'"
            @error="onPreviewImgError($event)"
          />
        </div>
        <!-- Carrusel sin láminas con imagen -->
        <div v-else-if="heroPreviewType === 'carousel'" class="w-full h-full flex items-center justify-center text-gray-500 text-sm px-4 text-center">
          <span>🎠 El carrusel no tiene láminas con imagen</span>
        </div>
        <!-- Placeholder si no hay media -->
        <div v-else class="w-full h-full flex items-center justify-center text-gray-500 text-sm">
          <span>🖼️ Vista previa — configura el fondo para verlo aquí</span>
        </div>

        <!-- Overlay con el título para simular el hero -->
        <div class="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-transparent flex items-center">
          <div class="px-6 md:px-10 max-w-lg">
            <p v-if="section.content.badge" class="text-white/90 text-xs md:text-sm mb-2 inline-block bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
              {{ section.content.badge }}
            </p>
            <h3 class="text-white font-serif font-bold text-xl md:text-3xl leading-tight whitespace-pre-line">
              {{ section.content.title || 'Título del hero' }}
            </h3>
            <p v-if="section.content.subtitle" class="text-white/80 text-xs md:text-sm mt-2 line-clamp-2">
              {{ section.content.subtitle }}
            </p>
          </div>
        </div>

        <!-- Etiqueta del tipo de fondo -->
        <span class="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-full uppercase tracking-wide">
          {{ heroPreviewType }}
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2 flex items-center justify-between gap-3">
          <span class="text-xs text-gray-400">El copy del hero (título, subtítulo, badge y botones) puede generarse con IA y luego editarse.</span>
          <button type="button" @click="generateHeroCopy" :disabled="generatingCopy" class="shrink-0 px-3 py-1.5 rounded-lg border border-primary-200 bg-primary-50 text-primary-700 text-xs font-medium hover:bg-primary-100 transition-colors disabled:opacity-50">
            {{ generatingCopy ? 'Generando...' : '✨ Generar copy' }}
          </button>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título principal</label>
          <textarea v-model="section.content.title" rows="3" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          <p class="text-xs text-gray-400 mt-1">Tip: usa «\n» para saltos de línea</p>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <textarea v-model="section.content.subtitle" rows="3" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Etiqueta (badge)</label>
          <input v-model="section.content.badge" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto botón principal</label>
          <input v-model="section.content.cta_text" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Link botón principal</label>
          <input v-model="section.content.cta_link" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto botón secundario</label>
          <input v-model="section.content.cta_secondary_text" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Link botón secundario</label>
          <input v-model="section.content.cta_secondary_link" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Tipo de fondo</label>
          <div class="flex gap-4 flex-wrap">
            <label class="inline-flex items-center gap-2">
              <input type="radio" value="video" v-model="section.content.media_type" class="text-primary-600" />
              <span class="text-sm">Video</span>
            </label>
            <label class="inline-flex items-center gap-2">
              <input type="radio" value="image" v-model="section.content.media_type" class="text-primary-600" />
              <span class="text-sm">Imagen</span>
            </label>
            <label class="inline-flex items-center gap-2">
              <input type="radio" value="carousel" v-model="section.content.media_type" class="text-primary-600" />
              <span class="text-sm">Carrusel</span>
            </label>
            <label class="inline-flex items-center gap-2">
              <input type="radio" value="none" v-model="section.content.media_type" class="text-primary-600" />
              <span class="text-sm">Sin fondo (color)</span>
            </label>
    </div>

          <p class="text-xs text-gray-400 mt-2 mb-3">
            Si eliges una imagen de fondo, se conmuta automáticamente al modo "Imagen".
          </p>

          <!-- Campo de fondo de color / gradiente (cuando media_type='none') -->
          <div v-if="section.content.media_type === 'none'" class="mt-3">
            <label class="block text-sm font-medium text-gray-700 mb-1">Color / gradiente de fondo</label>
            <input
              v-model="section.content.bg_color"
              type="text"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              placeholder="bg-gradient-to-br from-earth-900 via-primary-900 to-earth-900"
            />
            <p class="text-[11px] text-gray-400 mt-1">Clase Tailwind de fondo. P. ej. <code>bg-gradient-to-br from-earth-900 via-primary-900 to-earth-900</code> o <code>bg-primary-900</code>.</p>
    </div>

          <!-- Overlay / gradiente de legibilidad (cuando hay media de fondo) -->
          <div v-if="section.content.media_type !== 'none'" class="mt-3">
            <label class="block text-sm font-medium text-gray-700 mb-1">Overlay / gradiente de legibilidad</label>
            <input
              v-model="section.content.overlay_gradient"
              type="text"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              placeholder="bg-gradient-to-r from-earth-950/70 via-earth-950/50 to-transparent"
            />
            <p class="text-[11px] text-gray-400 mt-1">
              Escribe <code>none</code> para desactivarlo, o una clase Tailwind de gradiente/overlay
              (ej. <code>bg-gradient-to-r from-earth-950/40 via-earth-950/90 to-transparent</code>).
              Aplica a los tres modos, incluido <strong>Carrusel</strong>.
              Colores disponibles: <code>earth-50/100/200/800/900/950</code>,
              <code>primary-900/950</code>, <code>black</code>, <code>white</code>,
              <code>[#FAF8F5]</code> y <code>[#2F221B]</code> (opacidades de 10 en 10).
            </p>
    </div>

          <!-- Alineación del contenido -->
          <div class="mt-3">
            <label class="block text-sm font-medium text-gray-700 mb-1">Alineación del contenido</label>
            <div class="flex gap-4">
              <label class="inline-flex items-center gap-2">
                <input type="radio" value="left" v-model="section.content.text_align" class="text-primary-600" />
                <span class="text-sm">Izquierda</span>
              </label>
              <label class="inline-flex items-center gap-2">
                <input type="radio" value="center" v-model="section.content.text_align" class="text-primary-600" />
                <span class="text-sm">Centro</span>
              </label>
            </div>
          </div>
          <p class="text-xs text-gray-400 mt-2 mb-3">
            Si eliges una imagen de fondo, se conmuta automáticamente al modo "Imagen".
          </p>
        </div>

        <!-- Subir imagen de fondo (disponible en todo modo, comunica media_type a 'image') -->
        <div class="md:col-span-2" v-if="section.content.media_type !== 'carousel'">
          <label class="block text-sm font-medium text-gray-700 mb-1">Imagen de fondo (fondo del hero)</label>
          <div class="flex flex-wrap items-center gap-2">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" data-input-key="hero_bg" @change="onMediaUpload('media_url', $event)" />
            <button
              type="button"
              @click="triggerMediaUpload('hero_bg')"
              class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
              :disabled="uploadingField === 'media_url'"
            >{{ uploadingField === 'media_url' ? 'Subiendo...' : '📷 Subir imagen de fondo' }}</button>
            <span v-if="section.content.media_url" class="text-xs text-gray-400 truncate max-w-[280px]">{{ section.content.media_url }}</span>
          </div>
        </div>

        <!-- Imagen única -->
        <template v-if="section.content.media_type === 'image'">
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">Imagen de escritorio (desktop)</label>
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="section.content.media_url"
                type="url"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
                placeholder="https://... o /images/..."
              />
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" data-input-key="hero_image" @change="onMediaUpload('media_url', $event)" />
              <button
                type="button"
                @click="triggerMediaUpload('hero_image')"
                class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                :disabled="uploadingField === 'media_url'"
              >{{ uploadingField === 'media_url' ? 'Subiendo...' : '📷 Subir imagen' }}</button>
              <span class="text-xs text-gray-400">Dimensiones recomendadas: <strong>1920×1080 px</strong> (apaisada, se usa en pantallas ≥1024px)</span>
            </div>
          </div>
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">Imagen móvil <span class="text-gray-400 font-normal">(opcional — se muestra en pantallas &lt;1024px)</span></label>
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="section.content.media_url_mobile"
                type="url"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
                placeholder="https://... o /images/..."
              />
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" data-input-key="hero_image_mobile" @change="onMediaUpload('media_url_mobile', $event)" />
              <button
                type="button"
                @click="triggerMediaUpload('hero_image_mobile')"
                class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                :disabled="uploadingField === 'media_url_mobile'"
              >{{ uploadingField === 'media_url_mobile' ? 'Subiendo...' : '📷 Subir imagen móvil' }}</button>
              <span class="text-xs text-gray-400">Dimensiones recomendadas: <strong>750×1334 px</strong> (vertical)</span>
            </div>
            <p class="text-xs text-gray-400 mt-1.5">Si no subes imagen móvil, se usará la imagen de escritorio en todos los tamaños.</p>
          </div>
        </template>

        <!-- Video -->
        <template v-if="section.content.media_type === 'video'">
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">URL del video</label>
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="section.content.media_url"
                type="url"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
                placeholder="https://... o /images/..."
              />
              <input type="file" accept="video/mp4,video/webm,video/quicktime" class="hidden" data-input-key="hero_video" @change="onMediaUpload('media_url', $event)" />
              <button
                type="button"
                @click="triggerMediaUpload('hero_video')"
                class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                :disabled="uploadingField === 'media_url'"
              >{{ uploadingField === 'media_url' ? 'Subiendo...' : '🎬 Subir video' }}</button>
              <span class="text-xs text-gray-400">Dimensiones recomendadas: <strong>1920×1080 px</strong>, formato MP4</span>
            </div>
          </div>
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">URL del poster (imagen de portada)</label>
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="section.content.poster_url"
                type="url"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
                placeholder="https://... o /images/..."
              />
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" data-input-key="hero_poster" @change="onMediaUpload('poster_url', $event)" />
              <button
                type="button"
                @click="triggerMediaUpload('hero_poster')"
                class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                :disabled="uploadingField === 'poster_url'"
              >{{ uploadingField === 'poster_url' ? 'Subiendo...' : '📷 Subir imagen' }}</button>
              <span class="text-xs text-gray-400">Dimensiones recomendadas: <strong>1920×1080 px</strong> (apaisada)</span>
            </div>
          </div>
        </template>

        <!-- Carrusel -->
        <div v-if="section.content.media_type === 'carousel'" class="md:col-span-2 space-y-3">
          <div class="flex items-center justify-between">
            <label class="text-sm font-medium text-gray-700">Slides del carrusel</label>
            <button
              @click="addSlide"
              class="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >+ Agregar slide</button>
          </div>
          <p class="text-xs text-gray-400">Cada lámina tiene su propia imagen, titular, subtítulo, botón y enlace. Se reproducen en bucle automáticamente (5 s).</p>

          <div v-for="(slide, index) in section.content.slides" :key="index" class="p-3 bg-gray-50 rounded-lg space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-gray-700">Slide {{ index + 1 }}</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="moveSlide(index, -1)"
                  :disabled="index === 0"
                  class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Subir"
                >↑</button>
                <button
                  type="button"
                  @click="moveSlide(index, 1)"
                  :disabled="index === section.content.slides.length - 1"
                  class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Bajar"
                >↓</button>
                <button @click="section.content.slides.splice(index, 1)" class="text-red-400 hover:text-red-600 text-xs">Eliminar</button>
              </div>
            </div>

            <!-- Preview grande de la slide -->
            <div class="w-full h-32 md:h-40 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 relative">
              <img v-if="slide.image" :src="resolvePreviewSrc(slide.image)" class="w-full h-full object-cover" @error="onPreviewImgError($event)" />
              <div v-else class="w-full h-full flex items-center justify-center text-gray-300 text-3xl">🖼️</div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" :data-slide-index="index" @change="onSlideUpload(slide, $event)" />
              <button
                type="button"
                @click="triggerSlideUpload(slide)"
                class="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                :disabled="uploadingIndex === index"
              >
                {{ uploadingIndex === index ? 'Subiendo...' : '📷 Subir imagen' }}
              </button>
              <input
                v-model="slide.image"
                type="url"
                placeholder="URL de la imagen (https://... o /images/...)"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
              />
            </div>
            <p class="text-xs text-gray-400 -mt-1">Dimensiones recomendadas: <strong>1920×1080 px</strong> (apaisada). El sitio sirve la versión AVIF optimizada y usa el JPG como respaldo.</p>
            <div class="flex flex-wrap items-center gap-2">
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" :data-slide-mobile-index="index" @change="onSlideMobileUpload(slide, $event)" />
              <button
                type="button"
                @click="triggerSlideMobileUpload(slide)"
                class="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                :disabled="uploadingMobileIndex === index"
              >
                {{ uploadingMobileIndex === index ? 'Subiendo...' : '📱 Subir imagen móvil' }}
              </button>
              <input
                v-model="slide.image_mobile"
                type="url"
                placeholder="URL imagen móvil 4:5 (https://... o /images/hero-movil-...)"
                class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
              />
            </div>
            <p class="text-xs text-gray-400 -mt-1">Móvil: se usa en bloque apilado (imagen 4:5 con el producto completo). Recomendado <strong>1080×1350 px</strong>. Si se deja vacía, se recorta la imagen de escritorio.</p>
            <input
              v-model="slide.alt"
              type="text"
              placeholder="Texto alternativo (alt) descriptivo de la lámina"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
            />
            <input
              v-model="slide.title"
              type="text"
              placeholder="Titular (ej. Esta Navidad, regala calma)"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
            />
            <input
              v-model="slide.subtitle"
              type="text"
              placeholder="Subtítulo (ej. Kit Aromaterapia Lavanda · Palo Santo)"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
            />
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                v-model="slide.cta_text"
                type="text"
                placeholder="Texto del botón (ej. Ver kit)"
                class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
              />
              <input
                v-model="slide.cta_link"
                type="text"
                placeholder="Enlace del botón (ej. /product/kit-...)"
                class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Productos -->
    <div v-else-if="section.type === 'products'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Máximo de productos</label>
          <input v-model.number="section.content.max_products" type="number" min="1" max="12" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Mostrar "Ver catálogo"</label>
          <label class="inline-flex items-center gap-2 mt-2">
            <input type="checkbox" v-model="section.content.show_view_all" class="text-primary-600" />
            <span class="text-sm">Sí</span>
          </label>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Filtrar por categoría (opcional)</label>
          <select v-model="section.content.category_slug" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm bg-white">
            <option value="">— Automático (sin filtro) —</option>
            <option v-for="c in categories" :key="c.slug" :value="c.slug">{{ c.name }}</option>
          </select>
          <p class="text-xs text-gray-400 mt-1">Muestra automáticamente los productos activos de esta categoría. Si eliges productos manualmente abajo, esa selección tiene prioridad.</p>
        </div>
        <!-- 🔎 Selección manual de productos (curated) -->
        <div class="md:col-span-2">
          <div class="flex items-center justify-between">
            <label class="block text-sm font-medium text-gray-700 mb-1">
              Productos que se mostrarán {{ curatedProductsActive ? '(selección manual)' : '(automático: primero disponibles)' }}
            </label>
            <button
              v-if="section.content.product_ids && section.content.product_ids.length"
              type="button"
              @click="section.content.product_ids = []"
              class="text-xs text-primary-600 hover:text-primary-700 font-medium"
            >Limpiar selección (usar automático)</button>
          </div>
          <p class="text-xs text-gray-400 mb-2">
            Elige productos concretos de tu catálogo. Se muestran en este orden. Si dejas vacío, la sección muestra los primeros productos activos automáticamente.
          </p>

          <!-- Seleccionados (se muestran primero, en orden) -->
          <div v-if="selectedCatalogProductList.length" class="space-y-1.5 mb-2">
            <div
              v-for="(p, index) in selectedCatalogProductList"
              :key="p.id"
              class="flex items-center gap-3 p-2 rounded-lg border border-primary-200 bg-primary-50/60"
            >
              <img v-if="p.image" :src="p.image" alt="" class="w-9 h-9 rounded-md object-cover border border-primary-100 flex-shrink-0" @error="onPreviewImgError($event)" />
              <div v-else class="w-9 h-9 rounded-md bg-gray-100 border border-primary-100 flex items-center justify-center text-gray-300 text-sm flex-shrink-0">📦</div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-gray-800 truncate">{{ p.name }}</p>
                <p class="text-[11px] text-gray-400 truncate">{{ p.category || '—' }}</p>
              </div>
              <div class="flex items-center gap-1 flex-shrink-0">
                <button type="button" @click="moveCatalogProduct(section.content.product_ids, index, -1)" :disabled="index === 0" class="text-gray-400 hover:text-gray-600 disabled:opacity-25 text-xs px-1" title="Subir">↑</button>
                <button type="button" @click="moveCatalogProduct(section.content.product_ids, index, 1)" :disabled="selectedCatalogProductList.length - 1 === index" class="text-gray-400 hover:text-gray-600 disabled:opacity-25 text-xs px-1" title="Bajar">↓</button>
                <button type="button" @click="removeCatalogProduct(p.id)" class="text-red-400 hover:text-red-600 text-xs px-1" title="Quitar">✕</button>
              </div>
            </div>
          </div>

          <!-- Selector de catálogo (checkbox de productos no elegidos) -->
          <div class="border border-gray-200 rounded-xl p-2 bg-white max-h-52 overflow-y-auto">
            <template v-if="loadingCatalog">
              <p class="text-sm text-gray-400 px-2 py-3">Cargando productos…</p>
            </template>
            <template v-else-if="choosableCatalogProducts.length">
              <label
                v-for="p in choosableCatalogProducts"
                :key="p.id"
                class="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  class="text-primary-600 rounded"
                  :checked="isCatalogProductSelected(p.id)"
                  @change="toggleCatalogProduct(p, $event)"
                />
                <img v-if="p.image" :src="p.image" alt="" class="w-7 h-7 rounded object-cover flex-shrink-0" @error="onPreviewImgError($event)" />
                <div v-else class="w-7 h-7 rounded bg-gray-100 flex items-center justify-center text-gray-300 text-sm flex-shrink-0">📦</div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm text-gray-700 truncate">{{ p.name }}</p>
                  <p class="text-[11px] text-gray-400 truncate">{{ p.category || p.sku || '—' }}</p>
                </div>
              </label>
            </template>
            <p v-else class="text-sm text-gray-400 px-2 py-3">No quedan productos por elegir (o el catálogo está vacío).</p>
          </div>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto del enlace</label>
          <input v-model="section.content.view_all_text" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Link del enlace</label>
          <input v-model="section.content.view_all_link" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- Colección específica -->
    <div v-else-if="section.type === 'collection'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Colección</label>
          <select v-model="section.content.collection_id" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
            <option :value="null">Selecciona una colección...</option>
            <option v-for="col in collections" :key="col.id" :value="col.id">{{ col.name }}</option>
          </select>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Máximo de productos</label>
          <input v-model.number="section.content.max_products" type="number" min="1" max="12" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- Colecciones -->
    <div v-else-if="section.type === 'collections' || section.type === 'scents'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="inline-flex items-center gap-2">
            <input type="checkbox" v-model="section.content.show_all" class="text-primary-600" />
            <span class="text-sm font-medium text-gray-700">Mostrar mensaje "Todos los aromas disponibles"</span>
          </label>
        </div>

        <!-- 🌾 Selección manual de aromas (solo sección de aromas) -->
        <div v-if="section.type === 'scents'" class="md:col-span-2">
          <div class="flex items-center justify-between">
            <label class="block text-sm font-medium text-gray-700 mb-1">
              Aromas que se mostrarán {{ curatedScentsActive ? `(${section.content.scent_ids.length} seleccionados)` : '(automático: todos los aromas activos)' }}
            </label>
            <button
              v-if="curatedScentsActive"
              type="button"
              @click="section.content.scent_ids = []"
              class="text-xs text-primary-600 hover:text-primary-700 font-medium"
            >Limpiar selección (mostrar todos)</button>
          </div>
          <p class="text-xs text-gray-400 mb-2">
            Elige solo los aromas de esta temporada. Se muestran en este orden. Si dejas vacío, se muestran todos los aromas activos.
          </p>

          <!-- Seleccionados (se muestran primero, en orden) -->
          <div v-if="selectedScentList.length" class="space-y-1.5 mb-2">
            <div
              v-for="(s, index) in selectedScentList"
              :key="s.id"
              class="flex items-center gap-3 p-2 rounded-lg border border-primary-200 bg-primary-50/60"
            >
              <img v-if="s.image_url" :src="s.image_url" alt="" class="w-9 h-9 rounded-md object-cover border border-primary-100 flex-shrink-0" @error="onPreviewImgError($event)" />
              <div v-else class="w-9 h-9 rounded-md bg-gray-100 border border-primary-100 flex items-center justify-center text-sm flex-shrink-0">{{ s.emoji || '🌸' }}</div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-gray-800 truncate">{{ s.name }}</p>
                <p class="text-[11px] text-gray-400 truncate">{{ s.subtitle || '—' }}</p>
              </div>
              <div class="flex items-center gap-1 flex-shrink-0">
                <button type="button" @click="moveScent(section.content.scent_ids, index, -1)" :disabled="index === 0" class="text-gray-400 hover:text-gray-600 disabled:opacity-25 text-xs px-1" title="Subir">↑</button>
                <button type="button" @click="moveScent(section.content.scent_ids, index, 1)" :disabled="index === selectedScentList.length - 1" class="text-gray-400 hover:text-gray-600 disabled:opacity-25 text-xs px-1" title="Bajar">↓</button>
                <button type="button" @click="removeScent(s.id)" class="text-red-400 hover:text-red-600 text-xs px-1" title="Quitar">✕</button>
              </div>
            </div>
          </div>

          <!-- Selector de aromas no elegidos -->
          <div class="border border-gray-200 rounded-xl p-2 bg-white max-h-52 overflow-y-auto">
            <template v-if="loadingScents">
              <p class="text-sm text-gray-400 px-2 py-3">Cargando aromas…</p>
            </template>
            <template v-else-if="choosableScents.length">
              <label
                v-for="s in choosableScents"
                :key="s.id"
                class="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  class="text-primary-600 rounded"
                  :checked="isScentSelected(s.id)"
                  @change="toggleScent(s, $event)"
                />
                <img v-if="s.image_url" :src="s.image_url" alt="" class="w-7 h-7 rounded object-cover flex-shrink-0" @error="onPreviewImgError($event)" />
                <div v-else class="w-7 h-7 rounded bg-gray-100 flex items-center justify-center text-sm flex-shrink-0">{{ s.emoji || '🌸' }}</div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm text-gray-700 truncate">{{ s.name }}</p>
                  <p class="text-[11px] text-gray-400 truncate">{{ s.subtitle || '—' }}</p>
                </div>
              </label>
            </template>
            <p v-else class="text-sm text-gray-400 px-2 py-3">No quedan aromas por elegir (o el catálogo está vacío).</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Valores -->
    <div v-else-if="section.type === 'values'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>

      <div class="space-y-3 mt-4">
        <div v-for="(value, index) in section.content.values" :key="index" class="p-3 bg-gray-50 rounded-lg space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700">Valor {{ index + 1 }}</span>
            <div class="flex items-center gap-2">
              <button type="button" @click="moveItem(section.content.values, index, -1)" :disabled="index === 0" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Subir">↑</button>
              <button type="button" @click="moveItem(section.content.values, index, 1)" :disabled="index === section.content.values.length - 1" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Bajar">↓</button>
              <button @click="section.content.values.splice(index, 1)" class="text-red-400 hover:text-red-600 text-xs">Eliminar</button>
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2 items-center">
            <input v-model="value.title" type="text" placeholder="Título" class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            <div class="flex items-center gap-2">
              <span class="text-2xl w-8 text-center">{{ iconEmoji(value.icon) }}</span>
              <select v-model="value.icon" class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
                <option value="leaf">Hoja</option>
                <option value="shield">Escudo</option>
                <option value="heart">Corazón</option>
                <option value="sparkles">Estrellas</option>
              </select>
            </div>
          </div>
          <textarea v-model="value.description" rows="2" placeholder="Descripción" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <button @click="section.content.values.push({ icon: 'leaf', title: '', description: '' })" class="text-sm text-primary-600 hover:text-primary-700 font-medium">
          + Agregar valor
        </button>
      </div>
    </div>

    <!-- Confianza -->
    <div v-else-if="section.type === 'trust'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>

      <div class="space-y-3 mt-4">
        <div v-for="(feature, index) in section.content.features" :key="index" class="p-3 bg-gray-50 rounded-lg space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700">Característica {{ index + 1 }}</span>
            <div class="flex items-center gap-2">
              <button type="button" @click="moveItem(section.content.features, index, -1)" :disabled="index === 0" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Subir">↑</button>
              <button type="button" @click="moveItem(section.content.features, index, 1)" :disabled="index === section.content.features.length - 1" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Bajar">↓</button>
              <button @click="section.content.features.splice(index, 1)" class="text-red-400 hover:text-red-600 text-xs">Eliminar</button>
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-center">
            <input v-model="feature.title" type="text" placeholder="Título" class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            <input v-model="feature.description" type="text" placeholder="Descripción" class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            <div class="flex items-center gap-2">
              <span class="text-2xl w-8 text-center">{{ iconEmoji(feature.icon) }}</span>
              <select v-model="feature.icon" class="px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
                <option value="truck">Camión</option>
                <option value="package">Paquete</option>
                <option value="clock">Reloj</option>
                <option value="shield">Escudo</option>
                <option value="heart">Corazón</option>
              </select>
            </div>
          </div>
        </div>
        <button @click="section.content.features.push({ icon: 'truck', title: '', description: '' })" class="text-sm text-primary-600 hover:text-primary-700 font-medium">
          + Agregar característica
        </button>
      </div>
    </div>

    <!-- Reseñas -->
    <div v-else-if="section.type === 'reviews'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>

      <div class="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 leading-relaxed">
        ⭐ Las reseñas se gestionan en <strong>Reseñas de clientes</strong> (aprobación y vínculo con producto). La tienda muestra automáticamente las reseñas aprobadas en una cintilla animada.
      </div>
    </div>

    <!-- CTA -->
    <div v-else-if="section.type === 'cta'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto del botón</label>
          <input v-model="section.content.button_text" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Link del botón</label>
          <input v-model="section.content.button_link" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- Texto -->
    <div v-else-if="section.type === 'text'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Contenido (HTML)</label>
          <textarea v-model="section.content.body" rows="5" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" placeholder="<p>Tu texto aquí...</p>" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Alineación</label>
          <select v-model="section.settings.alignment" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
            <option value="center">Centrado</option>
            <option value="left">Izquierda</option>
            <option value="right">Derecha</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Imagen + Texto -->
    <div v-else-if="section.type === 'image_text'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">URL de la imagen</label>
          <div class="flex flex-col md:flex-row items-start md:items-center gap-3">
            <div class="w-full md:w-40 h-28 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 flex-shrink-0">
              <img
                :key="section.content.image_url"
                v-if="section.content.image_url"
                :src="section.content.image_url"
                class="w-full h-full object-cover"
                @error="onPreviewImgError($event)"
              />
              <div v-else class="w-full h-full flex items-center justify-center text-gray-300 text-2xl">🖼️</div>
            </div>
            <div class="flex-1 space-y-2 w-full">
              <div class="flex flex-wrap items-center gap-2">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" data-input-key="image_text" @change="onMediaUpload('image_url', $event)" />
                <button
                  type="button"
                  @click="triggerMediaUpload('image_text')"
                  class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
                  :disabled="uploadingField === 'image_url'"
                >{{ uploadingField === 'image_url' ? 'Subiendo...' : '📷 Subir imagen' }}</button>
                <button v-if="section.content.image_url" type="button" @click="section.content.image_url = ''" class="px-3 py-2 rounded-lg text-xs text-red-400 hover:text-red-600">Quitar</button>
              </div>
              <p class="text-xs text-gray-400 -mt-1.5">Dimensiones recomendadas: <strong>800×1200 px</strong> (vertical 2:3)</p>
              <input v-model="section.content.image_url" type="url" placeholder="https://... o /images/..." class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            </div>
          </div>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Contenido (HTML)</label>
          <textarea v-model="section.content.body" rows="4" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto del botón</label>
          <input v-model="section.content.button_text" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Link del botón</label>
          <input v-model="section.content.button_link" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Posición de la imagen</label>
          <select v-model="section.settings.image_position" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
            <option value="right">Derecha</option>
            <option value="left">Izquierda</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Galería -->
    <div v-else-if="section.type === 'gallery'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>

      <div class="space-y-3 mt-4">
        <div v-for="(image, index) in section.content.images" :key="index" class="p-3 bg-gray-50 rounded-lg space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700">Imagen {{ index + 1 }}</span>
            <div class="flex items-center gap-2">
              <button type="button" @click="moveItem(section.content.images, index, -1)" :disabled="index === 0" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Subir">↑</button>
              <button type="button" @click="moveItem(section.content.images, index, 1)" :disabled="index === section.content.images.length - 1" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1" title="Bajar">↓</button>
              <button @click="section.content.images.splice(index, 1)" class="text-red-400 hover:text-red-600 text-xs">Eliminar</button>
            </div>
          </div>

          <!-- Preview -->
          <div class="w-full h-32 md:h-40 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 relative">
            <img
              :key="`${image.url}-${index}`"
              v-if="image.url"
              :src="image.url"
              class="w-full h-full object-cover"
              @error="onPreviewImgError($event)"
            />
            <div v-else class="w-full h-full flex items-center justify-center text-gray-300 text-3xl">🖼️</div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" :data-input-key="`gallery-${index}`" @change="onImageListUpload(section.content.images, index, 'url', $event)" />
            <button
              type="button"
              @click="triggerMediaUpload(`gallery-${index}`)"
              class="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
              :disabled="uploadingList === `gallery-${index}`"
            >{{ uploadingList === `gallery-${index}` ? 'Subiendo...' : '📷 Subir imagen' }}</button>
            <input v-model="image.url" type="url" placeholder="URL de la imagen" class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          </div>
          <p class="text-xs text-gray-400 -mt-1">Dimensiones recomendadas: <strong>800×800 px</strong> (cuadrada)</p>
          <input v-model="image.caption" type="text" placeholder="Texto (opcional)" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <button @click="section.content.images.push({ url: '', caption: '' })" class="text-sm text-primary-600 hover:text-primary-700 font-medium">
          + Agregar imagen
        </button>
      </div>
    </div>

    <!-- HTML -->
    <div v-else-if="section.type === 'html'">
      <label class="block text-sm font-medium text-gray-700 mb-1">HTML libre</label>
      <textarea v-model="section.content.html" rows="8" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" placeholder="<div>Tu HTML aquí...</div>" />
    </div>

    <!-- Newsletter -->
    <div v-else-if="section.type === 'newsletter'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- Instagram (ícono + enlace de seguimiento, sin embed) -->
    <div v-else-if="section.type === 'instagram'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">
            Enlace de tu perfil de Instagram <span class="text-gray-400 font-normal">(se abre al hacer clic)</span>
          </label>
          <input v-model="section.content.profile_link" type="url" placeholder="https://www.instagram.com/pitayalab.mx/" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          <p class="text-xs text-gray-400 mt-1.5">
            Se muestra el ícono de Instagram con tu enlace. Ya no se incrusta el feed completo.
          </p>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto del botón</label>
          <input v-model="section.content.cta_text" type="text" placeholder="Síguenos en Instagram" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- Marketplaces (otros canales de venta) -->
    <div v-else-if="section.type === 'marketplaces'">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" placeholder="Encuéntranos en marketplaces" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" placeholder="Otros canales de venta" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>

        <div class="flex items-center justify-between pt-1">
          <label class="text-sm font-medium text-gray-700">Canales de venta</label>
          <button
            type="button"
            @click="section.content.channels = section.content.channels || []; section.content.channels.push({ name: '', link: '', icon: '🛍️', image: '' })"
            class="text-xs font-medium text-primary-600 hover:text-primary-700 px-3 py-1.5 rounded-lg border border-dashed border-primary-300 hover:bg-primary-50 transition-colors"
          >+ Agregar canal</button>
        </div>

        <div
          v-for="(ch, index) in section.content.channels || []"
          :key="index"
          class="space-y-2 p-3 rounded-xl border border-gray-200 bg-gray-50/50"
        >
          <EditorImageUrlField v-model="ch.image" label="Logo del marketplace (imagen)" />
          <div class="grid grid-cols-12 gap-2">
            <div class="col-span-2">
              <label class="block text-xs font-medium text-gray-500 mb-1">Ícono (respaldo)</label>
              <input v-model="ch.icon" type="text" placeholder="🛍️" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm text-center" />
            </div>
            <div class="col-span-5">
              <label class="block text-xs font-medium text-gray-500 mb-1">Nombre</label>
              <input v-model="ch.name" type="text" placeholder="Amazon México" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            </div>
            <div class="col-span-4">
              <label class="block text-xs font-medium text-gray-500 mb-1">Enlace</label>
              <input v-model="ch.link" type="url" placeholder="https://..." class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
            </div>
            <div class="col-span-1 flex items-end justify-end">
              <button type="button" @click="section.content.channels.splice(index, 1)" class="text-red-400 hover:text-red-600 text-xs">✕</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Carrusel Multimedia (imágenes y videos) -->
    <div v-else-if="section.type === 'media_carousel'">
      <!-- Vista previa en vivo -->
      <div class="mb-4 rounded-xl overflow-hidden border border-gray-200 bg-gray-900 relative" :style="{ aspectRatio: section.settings.aspect || '16 / 9' }">
        <template v-for="(slide, i) in section.content.slides || []" :key="i">
          <video
            v-if="slide.type === 'video' && slide.media_url && i === mcPreviewIndex"
            :src="slide.media_url"
            :poster="slide.poster_url || undefined"
            autoplay
            muted
            loop
            playsinline
            :class="['absolute inset-0 w-full h-full', mcObjectFit]"
          ></video>
          <img
            v-else-if="slide.type === 'video' && slide.poster_url && i === mcPreviewIndex"
            :src="slide.poster_url"
            :class="['absolute inset-0 w-full h-full', mcObjectFit]"
            @error="onPreviewImgError($event)"
          />
          <img
            v-else-if="slide.type !== 'video' && slide.media_url && i === mcPreviewIndex"
            :src="slide.media_url"
            :class="['absolute inset-0 w-full h-full', mcObjectFit]"
            @error="onPreviewImgError($event)"
          />
        </template>
        <div
          v-if="!((section.content.slides || []).some(s => s.media_url))"
          class="absolute inset-0 flex items-center justify-center text-gray-500 text-sm"
        >
          🎞️ Vista previa — agrega imágenes o videos
        </div>
        <span
          v-if="(section.content.slides || []).length"
          class="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-full"
        >
          {{ mcPreviewIndex + 1 }} / {{ (section.content.slides || []).length }}
        </span>
        <div v-if="(section.content.slides || []).length > 1" class="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
          <button
            v-for="(s, i) in section.content.slides || []"
            :key="i"
            type="button"
            @click="previewSlide = i"
            class="w-2 h-2 rounded-full transition-colors"
            :class="i === mcPreviewIndex ? 'bg-white' : 'bg-white/40 hover:bg-white/70'"
          ></button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo (etiqueta)</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>

      <!-- Ajustes del carrusel -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1">Proporción</label>
          <select v-model="section.settings.aspect" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
            <option value="16 / 9">16:9 (horizontal)</option>
            <option value="9 / 16">9:16 (vertical)</option>
            <option value="4 / 5">4:5 (vertical)</option>
            <option value="3 / 4">3:4 (vertical)</option>
            <option value="4 / 3">4:3</option>
            <option value="1 / 1">1:1 (cuadrada)</option>
            <option value="21 / 9">21:9 (cine)</option>
          </select>
          <p class="text-[11px] text-gray-400 mt-1">Para videos verticales elige <strong>9:16</strong> (o usa "Ajustar completo").</p>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1">Ajuste de media</label>
          <select v-model="section.settings.object_fit" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
            <option value="cover">Rellenar (recortar)</option>
            <option value="contain">Ajustar completo</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1">Avance automático</label>
          <select v-model="section.settings.interval" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm">
            <option :value="3">3 s</option>
            <option :value="5">5 s</option>
            <option :value="8">8 s</option>
            <option :value="0">Desactivado</option>
          </select>
        </div>
        <div class="flex items-end">
          <label class="inline-flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" v-model="section.settings.show_arrows" class="text-primary-600 rounded" />
            Flechas
          </label>
        </div>
        <div class="flex items-end">
          <label class="inline-flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" v-model="section.settings.show_dots" class="text-primary-600 rounded" />
            Puntos
          </label>
        </div>
      </div>

      <!-- Slides -->
      <div class="space-y-3">
        <div class="flex items-center justify-between pt-1">
          <label class="text-sm font-medium text-gray-700">Slides</label>
          <button
            type="button"
            @click="mcAddSlide()"
            class="text-xs font-medium text-primary-600 hover:text-primary-700 px-3 py-1.5 rounded-lg border border-dashed border-primary-300 hover:bg-primary-50 transition-colors"
          >+ Agregar slide</button>
        </div>
        <p class="text-xs text-gray-400 -mt-2">Cada slide puede ser una imagen o un video (autoplay, sin sonido, en bucle).</p>

        <div v-for="(slide, index) in section.content.slides || []" :key="index" class="p-3 bg-gray-50 rounded-lg space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700">Slide {{ index + 1 }}</span>
            <div class="flex items-center gap-1.5">
              <button type="button" @click="mcMoveSlide(index, -1)" :disabled="index === 0" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1">↑</button>
              <button type="button" @click="mcMoveSlide(index, 1)" :disabled="index === (section.content.slides || []).length - 1" class="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs px-1">↓</button>
              <button type="button" @click="section.content.slides.splice(index, 1)" class="text-red-400 hover:text-red-600 text-xs">Eliminar</button>
            </div>
          </div>

          <!-- Tipo -->
          <div class="flex gap-4">
            <label class="inline-flex items-center gap-2 text-sm">
              <input type="radio" value="image" v-model="slide.type" class="text-primary-600" />
              Imagen
            </label>
            <label class="inline-flex items-center gap-2 text-sm">
              <input type="radio" value="video" v-model="slide.type" class="text-primary-600" />
              Video
            </label>
          </div>

          <!-- Media -->
          <div class="flex flex-wrap items-center gap-2">
            <input
              v-model="slide.media_url"
              type="url"
              class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              :placeholder="slide.type === 'video' ? 'https://.../video.mp4' : 'https://.../imagen.jpg'"
            />
            <input
              type="file"
              class="hidden"
              :accept="slide.type === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/png,image/jpeg,image/webp'"
              :data-mc-slide="index"
              data-mc-field="media"
              @change="mcUploadMedia(slide, $event)"
            />
            <button
              type="button"
              @click="mcTriggerUpload(slide, 'media')"
              class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
              :disabled="uploadingIndex === index"
            >
              {{ uploadingIndex === index ? 'Subiendo...' : (slide.type === 'video' ? '🎬 Subir video' : '📷 Subir imagen') }}
            </button>
          </div>

          <!-- Poster (solo video) -->
          <div v-if="slide.type === 'video'" class="flex flex-wrap items-center gap-2">
            <input
              v-model="slide.poster_url"
              type="url"
              class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono"
              placeholder="Poster (imagen de portada) https://..."
            />
            <input type="file" class="hidden" accept="image/png,image/jpeg,image/webp" :data-mc-slide="index" data-mc-field="poster" @change="mcUploadPoster(slide, $event)" />
            <button
              type="button"
              @click="mcTriggerUpload(slide, 'poster')"
              class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors"
            >📷 Subir poster</button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Texto (caption)</label>
              <input v-model="slide.caption" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" placeholder="Opcional" />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Enlace al hacer clic</label>
              <input v-model="slide.link" type="url" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" placeholder="https://... (opcional)" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Encabezado de página (banner) -->
    <div v-else-if="section.type === 'page_header'">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Etiqueta (badge)</label>
          <input v-model="section.content.badge" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Resaltado del título</label>
          <input v-model="section.content.highlight" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea v-model="section.content.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto del botón</label>
          <input v-model="section.content.cta_text" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Enlace del botón</label>
          <input v-model="section.content.cta_link" type="url" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>

        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Imagen de fondo (opcional)</label>
          <div class="flex flex-wrap items-center gap-2">
            <input v-model="section.content.image_url" type="url" placeholder="https://..." class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" data-input-key="page_header_image" @change="onMediaUpload('image_url', $event)" />
            <button type="button" @click="triggerMediaUpload('page_header_image')" class="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-100 transition-colors">📷 Subir imagen</button>
          </div>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Overlay (oscurecido sobre la imagen)</label>
          <input v-model="section.content.overlay" type="text" placeholder="bg-earth-950/60" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm font-mono" />
        </div>

        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Alineación</label>
          <div class="flex gap-4">
            <label class="inline-flex items-center gap-2 text-sm">
              <input type="radio" value="center" v-model="section.content.alignment" class="text-primary-600" />
              Centrado
            </label>
            <label class="inline-flex items-center gap-2 text-sm">
              <input type="radio" value="left" v-model="section.content.alignment" class="text-primary-600" />
              Izquierda
            </label>
          </div>
        </div>
        <div class="md:col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Fondo (sin imagen)</label>
          <div class="flex gap-4">
            <label class="inline-flex items-center gap-2 text-sm">
              <input type="radio" value="light" v-model="section.settings.background" class="text-primary-600" />
              Claro (degradado)
            </label>
            <label class="inline-flex items-center gap-2 text-sm">
              <input type="radio" value="dark" v-model="section.settings.background" class="text-primary-600" />
              Oscuro
            </label>
          </div>
        </div>
        <div class="md:col-span-2">
          <label class="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" v-model="section.settings.compact" class="text-primary-600 rounded" />
            <span class="text-gray-700">Estilo compacto (menos altura)</span>
          </label>
        </div>
      </div>
    </div>

    <!-- B2B Stats -->
    <div v-else-if="section.type === 'b2b_stats'">
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <label class="text-sm font-medium text-gray-700">Estadísticas</label>
          <button
            @click="section.content.stats = section.content.stats || []; section.content.stats.push({ value: '', label: '' })"
            class="text-xs font-medium text-primary-600 hover:text-primary-700 px-3 py-1.5 rounded-lg border border-dashed border-primary-300 hover:bg-primary-50 transition-colors"
          >
            + Agregar stat
          </button>
        </div>
        <div
          v-for="(stat, index) in section.content.stats || []"
          :key="index"
          class="grid grid-cols-2 gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50/50"
        >
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1">Valor</label>
            <input v-model="stat.value" type="text" placeholder="25–35%" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1">Etiqueta</label>
            <input v-model="stat.label" type="text" placeholder="Dto. por volumen" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          </div>
          <div class="col-span-2 flex justify-end">
            <button @click="section.content.stats.splice(index, 1)" class="text-xs text-red-400 hover:text-red-600">Eliminar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- B2B Audiencia -->
    <div v-else-if="section.type === 'b2b_audience'">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <input v-model="section.content.subtitle" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="flex items-center justify-between">
          <label class="text-sm font-medium text-gray-700">Tarjetas</label>
          <button
            @click="section.content.cards = section.content.cards || []; section.content.cards.push({ icon: '📦', title: '', description: '', points: [], link: '', cta_text: 'Cotizar →', highlight: false })"
            class="text-xs font-medium text-primary-600 hover:text-primary-700 px-3 py-1.5 rounded-lg border border-dashed border-primary-300 hover:bg-primary-50 transition-colors"
          >
            + Agregar tarjeta
          </button>
        </div>
        <div
          v-for="(card, index) in section.content.cards || []"
          :key="index"
          class="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3"
        >
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Ícono</label>
              <input v-model="card.icon" type="text" placeholder="📦" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
              
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Título</label>
              <input v-model="card.title" type="text" placeholder="Mayoreo Comercial" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1">Descripción</label>
            <textarea v-model="card.description" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1">Puntos (uno por línea)</label>
            <textarea
              :value="(card.points || []).join('\n')"
              @input="card.points = $event.target.value.split('\n').filter(p => p.trim())"
              rows="3"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Enlace</label>
              <input v-model="card.link" type="text" placeholder="#calculadora-mayoreo" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
              
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Texto del botón</label>
              <input v-model="card.cta_text" type="text" placeholder="Cotizar →" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
            </div>
          </div>
          <div class="flex items-center justify-between">
            <label class="flex items-center gap-2 text-xs text-gray-600">
              <input type="checkbox" v-model="card.highlight" class="text-primary-600" />
              Destacar (borde ámbar)
            </label>
            <button @click="section.content.cards.splice(index, 1)" class="text-xs text-red-400 hover:text-red-600">Eliminar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- B2B Calculadora -->
    <div v-else-if="section.type === 'b2b_calculator'">
      <div class="grid grid-cols-1 gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Etiqueta (eyebrow)</label>
          <input v-model="section.content.eyebrow" type="text" placeholder="Mayoreo Comercial" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" placeholder="Calculadora de Mayoreo" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <textarea v-model="section.content.subtitle" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Texto introductorio (dentro de la tarjeta)</label>
          <textarea v-model="section.content.intro" rows="2" placeholder="Abre una categoría, escribe tus cantidades..." class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- B2B Recuerdos -->
    <div v-else-if="section.type === 'b2b_recuerdos'">
      <div class="grid grid-cols-1 gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Etiqueta (eyebrow)</label>
          <input v-model="section.content.eyebrow" type="text" placeholder="Recuerdos para Eventos" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" placeholder="Arma tu Recuerdo paso a paso" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Subtítulo</label>
          <textarea v-model="section.content.subtitle" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
      </div>
    </div>

    <!-- B2B FAQ -->
    <div v-else-if="section.type === 'b2b_faq'">
      <div class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Título</label>
          <input v-model="section.content.title" type="text" placeholder="Preguntas frecuentes B2B" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
        </div>
        <div class="flex items-center justify-between">
          <label class="text-sm font-medium text-gray-700">Preguntas</label>
          <button
            @click="section.content.faqs = section.content.faqs || []; section.content.faqs.push({ q: '', a: '' })"
            class="text-xs font-medium text-primary-600 hover:text-primary-700 px-3 py-1.5 rounded-lg border border-dashed border-primary-300 hover:bg-primary-50 transition-colors"
          >
            + Agregar pregunta
          </button>
        </div>
        <div
          v-for="(faq, index) in section.content.faqs || []"
          :key="index"
          class="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3"
        >
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1">Pregunta</label>
            <input v-model="faq.q" type="text" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1">Respuesta</label>
            <textarea v-model="faq.a" rows="2" class="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-primary-400 outline-none text-sm" />
          </div>
          <div class="flex justify-end">
            <button @click="section.content.faqs.splice(index, 1)" class="text-xs text-red-400 hover:text-red-600">Eliminar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Botón guardar -->
    <div class="flex justify-end pt-2 border-t border-gray-100">
      <button
        @click="$emit('save')"
        class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
        </svg>
        Guardar sección
      </button>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  section: { type: Object, required: true },
})

const emit = defineEmits(['save'])

// Referencia local a la prop. En `<script setup>` las props solo están
// disponibles vía `props.section`, no como variable global. Este computed
// expone `section` para que las funciones del script (subir media, agregar
// slides, reordenar, etc.) puedan usarla sin problema. `computed` se
// auto-importa en Nuxt (igual que `ref`).
const section = computed(() => props.section)

const supabase = useSupabase()
const collections = ref([])
const categories = ref([])

// Las imágenes del hero/vista previa se guardan con rutas relativas al STORE
// (p. ej. /images/hero-1-....jpg). El admin corre en otro origen, así que
// resolvemos esas rutas a la URL completa del store para que la vista previa
// pueda cargarlas sin 404.
const config = useRuntimeConfig()
// Dominio canónico del store en producción (donde vive /images/...).
const STORE_ORIGIN_FALLBACK = 'https://www.pitayalab.com.mx'

const generatingCopy = ref(false)

async function generateHeroCopy() {
  ensureContent()
  generatingCopy.value = true
  try {
    const res = await $fetch('/api/ai/generate-text', {
      method: 'POST',
      body: {
        task: 'hero',
        context: {
          page: section.value.page || 'home',
          type: section.value.type || 'hero',
          current: section.value.content,
        },
      },
    })
    if (res && typeof res === 'object') {
      section.value.content = { ...section.value.content, ...res }
      await autoSaveSection('copy generado por IA')
      alert('✨ Copy generado y guardado. Revisa y ajusta si hace falta.')
    }
  } catch (e) {
    alert('Error al generar el copy: ' + (e.data?.message || e.message))
  } finally {
    generatingCopy.value = false
  }
}

function resolvePreviewSrc(url) {
  if (!url) return url
  if (/^https?:\/\//i.test(url)) return url
  if (!url.startsWith('/')) return url

  let origin = String(config.public.storeUrl || '').replace(/\/+$/, '')
  // Si storeUrl no es un https real de producción (vacío, http, localhost o el
  // dominio viejo), usamos el dominio canónico para que la vista previa cargue
  // las imágenes del store sin depender de la config de Vercel.
  if (!/^https:\/\//i.test(origin) || /localhost|127\.0\.0\.1|pitayarosadesign/i.test(origin)) {
    origin = STORE_ORIGIN_FALLBACK
  }
  return origin + url
}

// Catálogo de productos para el bloque "products" (selección manual).
const catalogProducts = ref([])
const loadingCatalog = ref(false)

// Productos del catálogo que YA están en la selección manual (ordenados según
// el orden en `product_ids`).
const selectedCatalogProductList = computed(() => {
  const ids = section.value?.content?.product_ids
  if (!Array.isArray(ids) || !ids.length) return []
  const byId = new Map(catalogProducts.value.map(p => [p.id, p]))
  return ids.map(id => byId.get(id)).filter(Boolean)
})

// ¿Está activa la selección manual de productos en esta sección?
const curatedProductsActive = computed(() =>
  Array.isArray(section.value?.content?.product_ids) && section.value.content.product_ids.length > 0
)

// Productos del catálogo que NO están aún en la selección (para el picker).
const choosableCatalogProducts = computed(() => {
  const ids = section.value?.content?.product_ids
  const chosen = new Set(Array.isArray(ids) ? ids : [])
  return catalogProducts.value.filter(p => !chosen.has(p.id))
})

function isCatalogProductSelected(pid) {
  const ids = section.value?.content?.product_ids
  return Array.isArray(ids) && ids.includes(pid)
}

function toggleCatalogProduct(product, event) {
  ensureContent()
  if (!section.value.content.product_ids || !Array.isArray(section.value.content.product_ids)) {
    section.value.content.product_ids = []
  }
  // Usamos el id real (UUID) del producto: coincide con lo que filtra el store.
  const pid = product.id
  const idx = section.value.content.product_ids.indexOf(pid)
  if (event.target.checked) {
    if (idx === -1) section.value.content.product_ids.push(pid)
  } else if (idx !== -1) {
    section.value.content.product_ids.splice(idx, 1)
  }
}

function removeCatalogProduct(pid) {
  const ids = section.value?.content?.product_ids
  if (!Array.isArray(ids)) return
  const idx = ids.indexOf(pid)
  if (idx !== -1) ids.splice(idx, 1)
}

// Reordena un item dentro del array de ids seleccionados.
function moveCatalogProduct(ids, index, delta) {
  if (!Array.isArray(ids)) return
  const from = index
  const to = index + delta
  if (to < 0 || to >= ids.length) return
  const [moved] = ids.splice(from, 1)
  ids.splice(to, 0, moved)
}

// ===== Selección manual de aromas (sección "scents") =====
// Catálogo de aromas (fragrance_profiles) para curar la sección por temporada.
const scentOptions = ref([])
const loadingScents = ref(false)

// ¿Está activa la selección manual de aromas en esta sección?
const curatedScentsActive = computed(() =>
  Array.isArray(section.value?.content?.scent_ids) && section.value.content.scent_ids.length > 0
)

// Aromas ya seleccionados, en el orden guardado en `scent_ids`.
const selectedScentList = computed(() => {
  const ids = section.value?.content?.scent_ids
  if (!Array.isArray(ids) || !ids.length) return []
  const byId = new Map(scentOptions.value.map(s => [s.id, s]))
  return ids.map(id => byId.get(id)).filter(Boolean)
})

// Aromas que aún no están seleccionados (para el picker).
const choosableScents = computed(() => {
  const ids = section.value?.content?.scent_ids
  const chosen = new Set(Array.isArray(ids) ? ids : [])
  return scentOptions.value.filter(s => !chosen.has(s.id))
})

function isScentSelected(id) {
  const ids = section.value?.content?.scent_ids
  return Array.isArray(ids) && ids.includes(id)
}

function toggleScent(scent, event) {
  ensureContent()
  if (!Array.isArray(section.value.content.scent_ids)) {
    section.value.content.scent_ids = []
  }
  const idx = section.value.content.scent_ids.indexOf(scent.id)
  if (event.target.checked) {
    if (idx === -1) section.value.content.scent_ids.push(scent.id)
  } else if (idx !== -1) {
    section.value.content.scent_ids.splice(idx, 1)
  }
}

function removeScent(id) {
  const ids = section.value?.content?.scent_ids
  if (!Array.isArray(ids)) return
  const idx = ids.indexOf(id)
  if (idx !== -1) ids.splice(idx, 1)
}

// Reordena un aroma dentro de la selección manual.
function moveScent(ids, index, delta) {
  if (!Array.isArray(ids)) return
  const to = index + delta
  if (to < 0 || to >= ids.length) return
  const [moved] = ids.splice(index, 1)
  ids.splice(to, 0, moved)
}

async function loadScentOptions() {
  if (loadingScents.value) return
  loadingScents.value = true
  try {
    const { data, error } = await supabase
      .from('fragrance_profiles')
      .select('id, name, subtitle, emoji, image_url')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
    if (error) throw error
    scentOptions.value = data || []
  } catch (e) {
    console.warn('Error cargando aromas para selector:', e.message)
    scentOptions.value = []
  } finally {
    loadingScents.value = false
  }
}

async function loadCatalogProducts() {
  if (loadingCatalog.value) return
  loadingCatalog.value = true
  try {
    // El endpoint admin /api/products/list ya devuelve id, name, category,
    // sku, price e image (imagen principal o primera disponible).
    let list = []
    try {
      list = await $fetch('/api/products/list') || []
    } catch {
      list = []
    }
    catalogProducts.value = (list || []).map(p => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      price: p.price,
      image: p.image || null,
      category: p.category || '',
    }))
  } catch (e) {
    console.warn('Error cargando catálogo para selector:', e.message)
    catalogProducts.value = []
  } finally {
    loadingCatalog.value = false
  }
}

// ---------- Vista previa en vivo del hero ----------
// Láminas del carrusel que sí tienen imagen: son las únicas previsualizables
// (las láminas antiguas solo traían `link`).
const heroPreviewSlides = computed(() => {
  const slides = Array.isArray(section.content?.slides) ? section.content.slides : []
  return slides.filter((s) => s && (s.image || s.image_mobile || s.media_url))
})

// Determina el tipo de media a previsualizar, con la misma lógica de inferencia
// que usa el store (HeroSection.vue): si media_type dice 'video' pero la URL
// apunta a una imagen, se muestra la imagen.
const heroPreviewType = computed(() => {
  // 'none' no depende de media_url: se respeta siempre.
  const mt = section.content?.media_type
  if (mt === 'none') return 'none'
  // Con media_url presente, la extensión REAL del archivo es la fuente de
  // verdad (coincide con HeroSection.vue del store).
  const url = section.content?.media_url || section.content?.media_url_mobile
  // Carrusel: manda el modo elegido. Como red de seguridad también se muestra
  // el carrusel si hay láminas con imagen y no hay media única, para que la
  // vista previa no caiga en el placeholder cuando sí hay slides.
  if (mt === 'carousel' || (heroPreviewSlides.value.length && !url)) return 'carousel'
  if (url) return inferMediaType(url)
  // Sin media_url hay gradiente de color (no se previsualiza media).
  return 'none'
})

// Slide actual del carrusel en la vista previa
const heroPreviewSlide = ref(0)

// Indica si falló la carga de la imagen de fondo del hero en la vista previa
// (para no ocultarla semi-invisible, sino mostrar un error claro al admin).
const heroPreviewFailed = ref(false)

// Handler de error de carga de imágenes en la vista previa del editor.
// En lugar de atenuar la imagen a 15% de opacidad (que parece que "no se
// previsualiza"), muestro una señal visible para diagnosticar cuando una URL
// de optimización de imágenes no carga correctamente.
function onPreviewImgError(event) {
  // Marcar la imagen con error para avisar visualmente
  event.target.classList.add('img-error')
  // `heroPreviewFailed` es solo para la imagen única de fondo: si falla una
  // lámina del carrusel no debe invalidar el modo "Imagen".
  if (event.target?.dataset && 'heroBg' in event.target.dataset) {
    heroPreviewFailed.value = true
  }
}

// Reinicia el flag de error cuando cambia la URL del fondo
watch(
  () => section.content?.media_url,
  () => { heroPreviewFailed.value = false }
)

// Autoplay del carrusel en la vista previa
let heroPreviewTimer = null
function startHeroPreviewCarousel() {
  stopHeroPreviewCarousel()
  const total = heroPreviewSlides.value.length
  if (heroPreviewType.value === 'carousel' && total > 1) {
    heroPreviewTimer = setInterval(() => {
      heroPreviewSlide.value = (heroPreviewSlide.value + 1) % total
    }, 4000)
  }
}
function stopHeroPreviewCarousel() {
  if (heroPreviewTimer) {
    clearInterval(heroPreviewTimer)
    heroPreviewTimer = null
  }
}

// Reinicia el carrusel cuando cambia el tipo o las slides
watch(
  () => [heroPreviewType.value, heroPreviewSlides.value.length],
  () => {
    heroPreviewSlide.value = 0
    startHeroPreviewCarousel()
  },
  { immediate: true }
)

onBeforeUnmount(stopHeroPreviewCarousel)

// Infiere el tipo de media según la extensión de la URL
function inferMediaType(url) {
  const ext = (url || '').split('?')[0].split('.').pop()?.toLowerCase()
  return ['mp4', 'webm', 'mov'].includes(ext) ? 'video' : 'image'
}

async function loadCollections() {
  try {
    const { data, error } = await supabase
      .from('collections')
      .select('id, name')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
    if (error) throw error
    collections.value = data || []
  } catch (e) {
    console.warn('Error cargando colecciones:', e.message)
  }
}

async function loadCategories() {
  try {
    const { data, error } = await supabase
      .from('product_categories')
      .select('slug, name')
      .order('name', { ascending: true })
    if (error) throw error
    categories.value = data || []
  } catch (e) {
    console.warn('Error cargando categorías:', e.message)
    categories.value = []
  }
}

// Asegura que `section.content` exista como objeto. Algunas secciones pueden venir
// de la BD con `content` null/undefined (creadas o cargadas antes de popularlo).
// Sin esta protección, `section.value.content[field] = url` en `onMediaUpload` lanza:
//   "Cannot set properties of undefined (setting 'media_url')"
function ensureContent() {
  if (!section.value.content || typeof section.value.content !== 'object' || Array.isArray(section.value.content)) {
    section.value.content = {}
  }
}

// Asegura que el array de slides exista (para heroes creados antes de esta función)
// Se reasigna completo para garantizar la reactividad de Vue incluso si el objeto
// content viene "plano" desde la BD (no reactivo).
function ensureSlides() {
  ensureContent()
  if (!section.value.content.slides || !Array.isArray(section.value.content.slides)) {
    section.value.content.slides = []
  }
}

// Agrega un slide vacío al carrusel del hero.
// Reasignamos el array (spread) en lugar de push para forzar la actualización reactiva.
function addSlide() {
  ensureSlides()
  section.value.content.slides = [...section.value.content.slides, {
    image: '',
    image_mobile: '',
    alt: '',
    title: '',
    subtitle: '',
    cta_text: '',
    cta_link: '',
    link: '',
  }]
}

// Cuando el tipo de fondo cambia a carrusel, inicializa el array de slides
// Uso `?.` para tolerar que `section.value.content` pueda ser undefined en secciones
// antiguas o recién creadas (evita TypeError al montar el componente).
watch(
  () => section.value.content?.media_type,
  (val) => {
    if (val === 'carousel') ensureSlides()
  },
  { immediate: true }
)

// ---------- Upload de archivos media (hero) ----------
// El endpoint /api/site/upload-media recibe un archivo base64 y lo sube a
// Supabase Storage (bucket product-images), devolviendo la URL pública.
// Sirve para la imagen única (`media_url`), el video (`media_url`) y el poster
// (`poster_url`) del hero.
const uploadingField = ref(null)

function triggerMediaUpload(inputKey) {
  const input = document.querySelector(`input[data-input-key="${inputKey}"]`)
  if (input) input.click()
}

async function uploadToStorage(file) {
  // Videos y archivos grandes: subir DIRECTAMENTE a Supabase Storage desde el
  // cliente. Evita el límite de body HTTP del serverless de Vercel (~4.5 MB)
  // que causa el error 413 al enviar un video en base64 dentro del JSON.
  // El bucket 'product-images' acepta hasta 50 MB (file_size_limit configurado).
  const isImage = file && typeof file.type === 'string' && file.type.startsWith('image/')
  const BODY_LIMIT = 3.5 * 1024 * 1024 // ~3.5MB para dejar margen (base64 ≈ +33%)
  if (!isImage || file.size > BODY_LIMIT) {
    return await uploadDirectToStorage(file)
  }

  // Imágenes por debajo del límite: flujo actual con compresión + endpoint.
  // Comprimir/redimensionar la imagen en el cliente antes de enviarla, para
  // no exceder el límite de body de Vercel (~4.5 MB) que causa el error 413.
  // El endpoint recibe el archivo en base64 (≈33% más pesado que el binario),
  // así que una imagen de 1920x1080 pesada puede superar ese límite fácilmente.
  const processed = await compressImageIfNeeded(file)

  // Leer como Data URL (base64)
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(processed)
  })

  const res = await $fetch('/api/site/upload-media', {
    method: 'POST',
    body: { file: { name: processed.name, data: base64 } },
  })
  return res?.success && res?.url ? res.url : null
}

// Sube un archivo directo a Supabase Storage usando el cliente del admin
// (anon key). Es la vía robusta para videos y archivos grandes: el payload
// va directo a la API de Supabase Storage, que acepta hasta 50 MB, en lugar
// de pasar por el body del serverless (limitado ~4.5 MB).
async function uploadDirectToStorage(file) {
  if (!supabase) {
    alert('No se pudo configurar la subida directa de archivos grandes.')
    return null
  }
  try {
    const isVideo = /(mp4|webm|mov)$/i.test(file.name)
    const typePrefix = isVideo ? 'video' : 'image'
    const timestamp = Date.now()
    const sanitized = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()
    const filePath = `site-media/${typePrefix}-${timestamp}-${sanitized}`

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, {
        contentType: file.type || (isVideo ? 'video/mp4' : 'application/octet-stream'),
        cacheControl: '31536000',
        upsert: false,
      })

    if (uploadError) throw uploadError

    const { data: publicUrl } = supabase.storage
      .from('product-images')
      .getPublicUrl(filePath)

    return publicUrl.publicUrl
  } catch (e) {
    console.error('Error subiendo archivo directo a Supabase:', e)
    alert('Error al subir el archivo: ' + (e.message || 'Error desconocido'))
    return null
  }
}

// Redimensiona y comprime una imagen si es demasiado grande, para mantener la
// subida por debajo del límite de Vercel. Devuelve el archivo original si no
// necesita compresión (videos u otros, o imágenes ya ligeras).
async function compressImageIfNeeded(file) {
  const isImage = file && typeof file.type === 'string' && file.type.startsWith('image/')
  const maxBytes = 2.5 * 1024 * 1024 // 2.5 MB de umbral por archivo
  if (!isImage || file.size <= maxBytes) return file

  try {
    const url = URL.createObjectURL(file)
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('No se pudo leer la imagen'))
      i.src = url
    })

    // Redimensionar solo imágenes muy grandes (p. ej. >2400px) para no
    // degradar las de 1920x1080 que ya son la medida recomendada.
    const MAX_W = 2400
    const scale = Math.min(1, MAX_W / img.naturalWidth)
    const w = Math.round(img.naturalWidth * scale)
    const h = Math.round(img.naturalHeight * scale)

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (ctx) ctx.drawImage(img, 0, 0, w, h)

    // Comprimir a JPEG con calidad adaptativa: reduce la calidad en pasos hasta
    // que el resultado entre al presupuesto, mínimo 0.55 para no perder calidad.
    const dataUrl = await new Promise((resolve) => {
      const tryCompress = (q) => {
        const out = canvas.toDataURL('image/jpeg', q)
        const approxBytes = Math.ceil((out.length - 'data:image/jpeg;base64,'.length) * 3 / 4)
        if (approxBytes <= maxBytes || q <= 0.55) {
          resolve(out)
        } else {
          tryCompress(q - 0.1)
        }
      }
      tryCompress(0.85)
    })

    URL.revokeObjectURL(url)

    // Crear un File nuevo a partir del dataURL comprimido
    const byteString = atob(dataUrl.split(',')[1])
    const ab = new ArrayBuffer(byteString.length)
    const u8 = new Uint8Array(ab)
    for (let i = 0; i < byteString.length; i++) u8[i] = byteString.charCodeAt(i)
    const base = file.name.replace(/\.[^.]+$/, '')
    return new File([ab], `${base}.jpg`, { type: 'image/jpeg' })
  } catch (e) {
    console.warn('No se pudo comprimir la imagen, se envía original:', e.message)
    return file
  }
}

// Borra del bucket `product-images` una URL de media que ya no se usa (por
// ejemplo, la imagen/video anterior al reemplazarlo en una sección). El
// endpoint solo borra si el archivo ya no está referenciado en la BD.
async function deleteOldMedia(url) {
  try {
    await $fetch('/api/site/delete-media', {
      method: 'DELETE',
      body: { url },
    })
  } catch (e) {
    // No bloquear el flujo: si falla, el archivo queda como sobrante y se
    // puede limpiar después con scripts/cleanup-site-media.mjs.
    console.warn('No se pudo borrar el media anterior:', e.message)
  }
}

async function onMediaUpload(field, event) {
  const file = event.target.files?.[0]
  if (!file) return
  uploadingField.value = field
  ensureContent()
  const previousUrl = section.value.content?.[field] || ''
  try {
    console.log(`📤 Subiendo media a campo '${field}' (sección ${props.section?.type}, id=${props.section?.id})`)
    const url = await uploadToStorage(file)
    console.log('📤 Resultado de subida:', url ? 'OK' : 'NULL', url || '')
    if (url) {
      // Reasignar `content` con un objeto nuevo para forzar la reactividad de
      // Vue en TODOS los campos (v-model, preview). Mutar una propiedad anidada
      // (`section.value.content[field] = url`) no siempre dispara la vista cuando el
      // objeto content viene "plano" de la BD o de una sección recién creada.
      section.value.content = { ...section.value.content, [field]: url }
      // Si se subió una imagen como fondo del hero (media_url), cambiar el
      // tipo de fondo a 'image' para que la tienda la muestre correctamente.
      if (field === 'media_url' && file.type && file.type.startsWith('image/')) {
        section.value.content = { ...section.value.content, media_type: 'image' }
      }
      // AUTO-GUARD: persistir de inmediato cualquier media subida, para que la
      // tienda y la vista previa reflejen el cambio aunque el usuario no pulse
      // el botón "Guardar sección". Antes esto solo ocurría para el hero
      // (media_url/poster_url), por lo que en bloques como "Imagen + Texto",
      // "Galería" o reseñas la imagen se perdía al recargar.
      await autoSaveSection(`media '${field}'`)

      // Limpiar el archivo anterior para no acumular copias en Storage.
      if (previousUrl && previousUrl !== url && previousUrl.includes('/product-images/')) {
        await deleteOldMedia(previousUrl)
      }
    } else {
      alert('No se pudo subir el archivo')
    }
  } catch (e) {
    console.error('Error subiendo media:', e)
    alert('Error al subir el archivo: ' + e.message)
  } finally {
    uploadingField.value = null
    event.target.value = ''
  }
}

// Persiste de inmediato el estado actual de la sección (content + settings) vía
// el endpoint de update. Se usa tras cada subida de media para que al recargar
// la página o previsualizar la tienda no se pierda la imagen.
async function autoSaveSection(what) {
  if (!props.section?.id) return
  try {
    await $fetch('/api/sections/update', {
      method: 'PUT',
      body: {
        id: props.section.id,
        title: props.section.title,
        content: section.value.content,
        settings: section.value.settings,
      },
    })
    console.log(`🖼️ Auto-guardado tras subir: ${what}`)
  } catch (e) {
    console.error('Error al auto-guardar sección tras subir media:', e)
    alert('La imagen se subió, pero hubo un error al guardar la sección: ' + e.message)
  }
}

// ---------- Upload de listas de imágenes (galería, reseñas) ----------
// Permite subir imágenes para ítems indexados dentro de un array.
// `triggerMediaUpload` está definido en la sección del hero y se reutiliza aquí.
const uploadingList = ref(null)

async function onImageListUpload(array, index, field, event) {
  ensureContent()
  const file = event.target.files?.[0]
  if (!file) return
  uploadingList.value = `${array === section.value.content.images ? 'gallery' : 'list'}-${index}`
  try {
    const url = await uploadToStorage(file)
    if (url && array[index]) {
      array[index][field] = url
      await autoSaveSection('imagen de lista')
    } else {
      alert('No se pudo subir la imagen')
    }
  } catch (e) {
    console.error('Error subiendo imagen de lista:', e)
    alert('Error al subir la imagen: ' + e.message)
  } finally {
    uploadingList.value = null
    event.target.value = ''
  }
}

// Reordenar cualquier array de items (slides, galería, valores...)
// Reasigna el array en `section.content` para forzar la reactividad de Vue.
function moveItem(array, index, delta) {
  if (!Array.isArray(array)) return
  const target = index + delta
  if (target < 0 || target >= array.length) return
  const [removed] = array.splice(index, 1)
  array.splice(target, 0, removed)
  // Buscar la clave de contenido que referencia este array y reasignarla
  for (const key of Object.keys(section.value.content)) {
    if (section.value.content[key] === array) {
      section.value.content[key] = [...array]
      break
    }
  }
}

// ---------- Upload del carrusel ----------
const uploadingIndex = ref(-1)
const uploadingMobileIndex = ref(-1)

// ---------- Carrusel Multimedia ----------
const previewSlide = ref(0)
const mcPreviewIndex = computed(() => {
  const total = (section.value.content?.slides || []).length
  if (!total) return 0
  return Math.min(previewSlide.value, total - 1)
})
const mcObjectFit = computed(() =>
  section.value.settings?.object_fit === 'contain' ? 'object-contain' : 'object-cover'
)

function triggerSlideUpload(slide) {
  // El input con data-slide-index coincide con el índice de la slide
  ensureSlides()
  const idx = (section.value.content.slides || []).indexOf(slide)
  const input = document.querySelector(`input[data-slide-index="${idx}"]`)
  if (input) input.click()
}

async function onSlideUpload(slide, event) {
  ensureSlides()
  const file = event.target.files?.[0]
  if (!file) return
  const idx = section.value.content.slides.indexOf(slide)
  uploadingIndex.value = idx
  try {
    const url = await uploadToStorage(file)
    if (url) {
      slide.image = url
      await autoSaveSection('imagen de carrusel')
    } else {
      alert('No se pudo subir la imagen')
    }
  } catch (e) {
    console.error('Error subiendo slide:', e)
    alert('Error al subir la imagen: ' + e.message)
  } finally {
    uploadingIndex.value = -1
    event.target.value = ''
  }
}

function triggerSlideMobileUpload(slide) {
  ensureSlides()
  const idx = (section.value.content.slides || []).indexOf(slide)
  const input = document.querySelector(`input[data-slide-mobile-index="${idx}"]`)
  if (input) input.click()
}

async function onSlideMobileUpload(slide, event) {
  ensureSlides()
  const file = event.target.files?.[0]
  if (!file) return
  const idx = section.value.content.slides.indexOf(slide)
  uploadingMobileIndex.value = idx
  try {
    const url = await uploadToStorage(file)
    if (url) {
      slide.image_mobile = url
      await autoSaveSection('imagen móvil de carrusel')
    } else {
      alert('No se pudo subir la imagen')
    }
  } catch (e) {
    console.error('Error subiendo imagen móvil:', e)
    alert('Error al subir la imagen: ' + e.message)
  } finally {
    uploadingMobileIndex.value = -1
    event.target.value = ''
  }
}

// Reordenar slides dentro del carrusel (delega en el helper genérico moveItem)
function moveSlide(index, delta) {
  ensureSlides()
  moveItem(section.value.content.slides || [], index, delta)
}

// ---------- Carrusel Multimedia (imagen/video por slide) ----------
function mcAddSlide() {
  const c = section.value.content || (section.value.content = {})
  const slides = Array.isArray(c.slides) ? c.slides : []
  c.slides = [...slides, { type: 'image', media_url: '', poster_url: '', caption: '', link: '' }]
}

function mcTriggerUpload(slide, field) {
  const slides = section.value.content?.slides || []
  const idx = slides.indexOf(slide)
  const input = document.querySelector(`input[data-mc-slide="${idx}"][data-mc-field="${field}"]`)
  if (input) input.click()
}

async function mcUploadMedia(slide, event) {
  const file = event.target.files?.[0]
  if (!file) return
  const slides = section.value.content?.slides || []
  const idx = slides.indexOf(slide)
  uploadingIndex.value = idx
  try {
    const url = await uploadToStorage(file)
    if (url) {
      slide.media_url = url
      if (file.type && file.type.startsWith('video/')) slide.type = 'video'
      await autoSaveSection('slide multimedia')
    } else {
      alert('No se pudo subir el archivo')
    }
  } catch (e) {
    console.error('Error subiendo slide multimedia:', e)
    alert('Error al subir el archivo: ' + e.message)
  } finally {
    uploadingIndex.value = -1
    event.target.value = ''
  }
}

async function mcUploadPoster(slide, event) {
  const file = event.target.files?.[0]
  if (!file) return
  try {
    const url = await uploadToStorage(file)
    if (url) {
      slide.poster_url = url
      await autoSaveSection('poster de slide')
    } else {
      alert('No se pudo subir la imagen')
    }
  } catch (e) {
    console.error('Error subiendo poster:', e)
    alert('Error al subir la imagen: ' + e.message)
  } finally {
    event.target.value = ''
  }
}

function mcMoveSlide(index, delta) {
  const c = section.value.content || (section.value.content = {})
  const slides = Array.isArray(c.slides) ? c.slides : []
  const target = index + delta
  if (target < 0 || target >= slides.length) return
  const copy = [...slides]
  const [moved] = copy.splice(index, 1)
  copy.splice(target, 0, moved)
  c.slides = copy
}

// Devuelve el emoji correspondiente a un icono (valores y confianza)
function iconEmoji(icon) {
  const map = {
    leaf: '🍃', shield: '🛡️', heart: '❤️', sparkles: '✨',
    truck: '🚚', package: '📦', clock: '⏱',
  }
  return map[icon] || '•'
}

onMounted(loadCollections)
onMounted(loadCategories)

// Carga el catálogo de productos cuando el formulario corresponde a una
// sección de productos (para la selección manual / curated).
onMounted(() => {
  if (props.section?.type === 'products') loadCatalogProducts()
})
watch(
  () => props.section?.type,
  (t) => { if (t === 'products') loadCatalogProducts() }
)

// Carga los aromas cuando la sección es de tipo "scents" (selección manual).
onMounted(() => {
  if (props.section?.type === 'scents') loadScentOptions()
})
watch(
  () => props.section?.type,
  (t) => { if (t === 'scents') loadScentOptions() }
)
</script>

<style scoped>
/* Marca visual para imágenes que fallan al cargar en las vistas previas del editor */
.img-error {
  opacity: 0.15;
}
</style>
