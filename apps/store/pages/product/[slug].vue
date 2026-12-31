<template>
  <div class="min-h-screen bg-white">
    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center min-h-[60vh]">
      <div class="text-center">
        <div class="w-12 h-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
        <p class="text-earth-500">Cargando producto...</p>
      </div>
    </div>

    <!-- Error / No encontrado -->
    <div v-else-if="error" class="flex items-center justify-center min-h-[60vh]">
      <div class="text-center max-w-md mx-auto px-4">
        <p class="text-6xl mb-4">🔍</p>
        <h1 class="text-2xl font-serif font-bold text-earth-900 mb-2">Producto no encontrado</h1>
        <p class="text-earth-500 mb-6">El producto que buscas no existe o ha sido removido.</p>
        <NuxtLink to="/catalog" class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-full text-sm font-semibold transition-all">
          ← Volver al catálogo
        </NuxtLink>
      </div>
    </div>

    <!-- Producto -->
    <template v-else-if="product">
      <!-- Breadcrumb -->
      <nav class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2">
        <ol class="flex items-center gap-2 text-sm text-earth-400">
          <li><NuxtLink to="/" class="hover:text-primary-600 transition-colors">Inicio</NuxtLink></li>
          <li>/</li>
          <li><NuxtLink to="/catalog" class="hover:text-primary-600 transition-colors">Catálogo</NuxtLink></li>
          <li>/</li>
          <li v-if="product.category" class="text-earth-600">{{ product.category }}</li>
          <li v-if="product.category">/</li>
          <li class="text-earth-800 font-medium truncate max-w-[200px]">{{ product.name }}</li>
        </ol>
      </nav>

      <!-- Contenido principal -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <!-- Columna izquierda: Galería del PRODUCTO.
               Si la variante (aroma) seleccionada tiene una imagen propia asignada
               desde la galería del producto, esa imagen se muestra como principal. -->
          <div class="space-y-4">
            <div
              class="relative aspect-square rounded-3xl overflow-hidden bg-earth-50 shadow-sm border border-earth-100 select-none touch-pan-y cursor-grab active:cursor-grabbing"
              @pointerdown="onGalleryPointerDown"
              @pointerup="onGalleryPointerUp"
              @pointercancel="onGalleryPointerCancel"
            >
              <img
                v-if="activeImage"
                :key="activeImage"
                :src="useOptimizedImage(activeImage, { width: 1000, quality: 80 })"
                :alt="activeImageAlt"
                class="w-full h-full object-cover pointer-events-none animate-fadeIn"
                fetchpriority="high"
                decoding="async"
                draggable="false"
                @error="onMainImageError"
              />
              <div v-else class="w-full h-full flex items-center justify-center text-earth-300">
                <svg class="w-24 h-24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                </svg>
              </div>

              <!-- Controles: flechas + puntos (solo si hay más de una imagen) -->
              <template v-if="productGalleryImages.length > 1">
                <button
                  type="button"
                  @click="prevImage"
                  class="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 backdrop-blur-sm text-earth-700 hover:bg-white shadow-sm flex items-center justify-center transition-colors"
                  aria-label="Imagen anterior"
                >
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
                  </svg>
                </button>
                <button
                  type="button"
                  @click="nextImage"
                  class="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 backdrop-blur-sm text-earth-700 hover:bg-white shadow-sm flex items-center justify-center transition-colors"
                  aria-label="Imagen siguiente"
                >
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                  </svg>
                </button>

                <div class="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                  <span
                    v-for="(img, i) in productGalleryImages"
                    :key="img.key"
                    class="h-2 rounded-full transition-all duration-300"
                    :class="(!showingVariantImage && activeGalleryIndex === i) ? 'w-5 bg-primary-600' : 'w-2 bg-earth-300/80'"
                  ></span>
                </div>
              </template>
            </div>

            <!-- Thumbnails: SOLO imágenes reales del producto físico (sin interferir con el aroma) -->
            <div v-if="productGalleryImages.length > 1" class="flex gap-3 overflow-x-auto pb-2">
              <button
                v-for="(img, index) in productGalleryImages"
                :key="img.key"
                @click="selectGalleryImage(index)"
                class="w-20 h-20 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all"
                :class="(!showingVariantImage && activeGalleryIndex === index) ? 'border-primary-500 shadow-md' : 'border-earth-200 hover:border-earth-300'"
              >
                <div class="w-full h-full bg-white flex items-center justify-center">
                  <img :src="useOptimizedImage(img.url, { width: 160, quality: 80 })" :alt="img.alt || product.name" class="w-full h-full object-contain p-0.5" loading="lazy" decoding="async" @error="markImageBroken(img.key)" />
                </div>
              </button>
            </div>
          </div>

          <!-- Columna derecha: Información -->
          <div class="flex flex-col">
            <!-- Distintivo -->
            <span
              v-if="productBadge"
              class="inline-flex items-center w-fit px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide text-white mb-3"
              :class="productBadgeClass"
            >
              {{ productBadge }}
            </span>

            <!-- Categoría -->
            <span class="text-primary-600 font-semibold text-sm uppercase tracking-wider mb-2">
              {{ product.category || 'Producto' }}
            </span>

            <!-- Nombre -->
            <h1 class="text-3xl md:text-4xl font-serif font-bold text-earth-900 mb-2">
              {{ product.name }}
            </h1>

            <!-- Subtítulo -->
            <p v-if="product.subtitle" class="text-lg text-earth-500 mb-4">
              {{ product.subtitle }}
            </p>

            <!-- Calificación (clic → sección de reseñas) -->
            <a
              v-if="product.reviewCount > 0"
              href="#reseñas"
              class="inline-flex items-center gap-2 mb-4 group"
            >
              <span class="flex items-center gap-0.5">
                <svg
                  v-for="i in 5"
                  :key="i"
                  class="w-4 h-4"
                  :class="i <= Math.round(product.avgRating) ? 'text-amber-400' : 'text-earth-200'"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.163c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.539 1.118l-3.367-2.447a1 1 0 00-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.363-1.118L2.062 9.385c-.783-.57-.38-1.81.588-1.81h4.163a1 1 0 00.95-.69l1.286-3.958z"/>
                </svg>
              </span>
              <span class="text-sm font-semibold text-earth-700">{{ formatRating(product.avgRating) }}</span>
              <span class="text-sm text-earth-400 group-hover:text-primary-600 transition-colors">({{ product.reviewCount }})</span>
            </a>

            <!-- Precio: refleja la variante seleccionada; "desde" solo como nota si hay rango -->
            <div class="mb-6">
              <div class="flex items-baseline gap-3 flex-wrap">
                <span class="text-3xl font-bold text-earth-900">
                  ${{ formatPrice(activePrice) }}
                </span>
                <span v-if="activeCompareAtPrice" class="text-lg text-earth-400 line-through">${{ formatPrice(activeCompareAtPrice) }}</span>
                <span v-if="activeDiscountPercent > 0" class="bg-green-100 text-green-700 text-xs font-semibold px-2.5 py-1 rounded-full">
                  -{{ activeDiscountPercent }}%
                </span>
              </div>
              <p v-if="hasVariantPriceRange" class="text-sm text-earth-500 mt-1">
                Desde ${{ formatPrice(minVariantPrice) }}
              </p>
            </div>

            <!-- Descripción: el texto viene de Supabase con saltos de línea
                 reales (\n), así que el párrafo usa whitespace-pre-line para
                 separar párrafos, encabezados y viñetas. Arranca colapsada
                 para que el selector de cantidad y "Agregar al carrito"
                 queden a la vista sin recorrer un bloque largo en móvil. -->
            <div v-if="product.description || product.longDescription" class="mb-6">
              <div ref="descEl" :class="isDescriptionCollapsed ? 'desc-collapsed' : ''">
                <p
                  v-if="product.description"
                  class="text-earth-600 leading-relaxed whitespace-pre-line break-words"
                >
                  {{ product.description }}
                </p>

                <div v-if="product.longDescription" class="bg-earth-50 rounded-2xl p-5 mt-4">
                  <p class="text-sm text-earth-600 leading-relaxed whitespace-pre-line break-words">
                    {{ product.longDescription }}
                  </p>
                </div>
              </div>

              <button
                v-if="descriptionIsCollapsible"
                type="button"
                class="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700 transition-colors"
                :aria-expanded="descriptionExpanded"
                @click="toggleDescription"
              >
                {{ descriptionExpanded ? 'Ver menos' : 'Leer descripción completa' }}
                <svg
                  class="w-4 h-4 transition-transform duration-200"
                  :class="descriptionExpanded ? 'rotate-180' : ''"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
                </svg>
              </button>
            </div>

            <!-- Variantes (Aromas) -->
            <!-- Selector de variantes -->
            <div v-if="product.variants && product.variants.length > 0" class="mb-6">
              <!-- Selector de aroma: solo se muestra si hay más de una variante -->
              <template v-if="product.variants.length > 1">
              <!-- Modelo flexible (dimensiones: ej. Aroma + Tamaño) -->
              <template v-if="isFlexibleVariants">
                <div class="flex items-center justify-between gap-3 mb-3 flex-wrap">
                  <h3 class="text-sm font-semibold text-earth-700">Opciones:</h3>
                  <NuxtLink
                    v-if="flexibleDimensions[0]?.type === 'Aroma'"
                    to="/catalog"
                    class="text-[11px] font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1"
                    title="Descubre cada aroma en el catálogo"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
                    </svg>
                    Explorar aromas
                  </NuxtLink>
                </div>

                <!-- Selector por cada dimensión -->
                <div v-for="(dim, di) in flexibleDimensions" :key="di" class="mb-4">
                  <p class="text-xs font-semibold text-earth-500 uppercase tracking-wide mb-2">
                    {{ dim.type === 'Aroma' ? 'Elige tu aroma' : `Elige tu ${dim.type.toLowerCase()}` }}:
                  </p>
                  <div class="flex flex-wrap gap-2">
                    <button
                      v-for="val in dim.values"
                      :key="val"
                      @click="di === 0 ? selectDim1(val) : selectDim2(val)"
                      class="px-4 py-2.5 rounded-xl text-sm font-medium transition-all border-2"
                      :class="(di === 0 ? selectedDim1 : selectedDim2) === val
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-earth-200 bg-white text-earth-600 hover:border-earth-300'"
                    >
                      {{ val }}
                    </button>
                  </div>
                </div>
              </template>

              <!-- Modelo legacy (solo aroma) -->
              <template v-else>
                <div class="flex items-center justify-between gap-3 mb-3 flex-wrap">
                  <h3 class="text-sm font-semibold text-earth-700">Elige tu aroma:</h3>
                  <NuxtLink
                    to="/catalog"
                    class="text-[11px] font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1"
                    title="Descubre cada aroma en el catálogo"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
                    </svg>
                    Explorar aromas
                  </NuxtLink>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="variant in product.variants"
                    :key="variant.id"
                    @click="selectVariant(variant)"
                    class="px-4 py-2.5 rounded-xl text-sm font-medium transition-all border-2"
                    :class="[
                      selectedVariant?.id === variant.id
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-earth-200 bg-white text-earth-600 hover:border-earth-300',
                      variantStock(variant) <= 0 ? 'opacity-60 border-dashed text-earth-400' : ''
                    ]"
                  >
                    {{ variant.name }}
                    <span v-if="variantStock(variant) <= 0" class="font-semibold text-red-500">(Agotado)</span>
                  </button>
                </div>
              </template>
              </template>

              <!-- 🌸 Tarjeta contextual del aroma seleccionado
                   Contenido editorial propio del aroma (imagen del perfil aromático,
                   notas y experiencia). Es independiente de la imagen de la variante
                   que pueda mostrarse en la galería del producto (izquierda). -->
              <div
                v-if="selectedFragrance"
                class="mt-5 rounded-2xl border border-earth-100 bg-earth-50/50 overflow-hidden"
              >
                <div class="flex items-stretch p-4 gap-4">
                  <!-- Miniatura del aroma (propia, NO en la galería del producto) -->
                  <div class="w-24 h-24 rounded-xl overflow-hidden bg-earth-100 flex-shrink-0 shrink-0">
                    <img
                      v-if="selectedFragrance.image"
                      :src="useOptimizedImage(selectedFragrance.image, { width: 200, quality: 80 })"
                      :alt="selectedFragrance.name || 'Aroma'"
                      class="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    <div v-else class="w-full h-full flex items-center justify-center text-3xl">
                      {{ selectedFragrance.emoji || '🌸' }}
                    </div>
                  </div>

                  <!-- Información del aroma -->
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center flex-wrap gap-1.5 mb-1">
                      <p class="text-base font-serif font-bold text-earth-900 truncate">{{ selectedFragrance.name }}</p>
                      <span
                        v-if="selectedFragrance.family"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-primary-100 bg-white text-primary-700 text-[10px] font-medium"
                      >
                        {{ familyLabel(selectedFragrance.family) }}
                      </span>
                      <span
                        v-if="selectedFragrance.hotelReference"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-amber-200 bg-white text-amber-700 text-[10px] font-medium"
                      >
                        ✨ {{ selectedFragrance.hotelReference }}
                      </span>
                    </div>
                    <p v-if="selectedFragrance.experience" class="text-sm text-earth-600 leading-relaxed">
                      {{ selectedFragrance.experience }}
                    </p>
                    <p v-if="selectedFragrance.description" class="text-xs text-earth-500 leading-relaxed mt-1">
                      {{ selectedFragrance.description }}
                    </p>
                  </div>
                </div>

                <!-- Notas aromáticas estructuradas (SAL / COR / FONDO) -->
                <div v-if="selectedFragrance.notesList && selectedFragrance.notesList.length" class="px-4 pb-4 flex flex-wrap gap-1.5">
                  <span
                    v-for="note in selectedFragrance.notesList"
                    :key="note.label"
                    class="inline-flex items-baseline gap-1 px-2 py-1 rounded-lg border border-earth-100 bg-white/70"
                  >
                    <span class="text-[9px] font-semibold text-primary-600 uppercase tracking-wider">{{ note.label }}</span>
                    <span class="text-[11px] text-earth-700 font-medium">{{ note.values }}</span>
                  </span>
                </div>
              </div>
            </div>

            <!-- Stock y envío -->
            <div class="flex flex-wrap items-center gap-4 mb-4 text-sm">
              <!-- En stock -->
              <span v-if="currentStock > 0" class="flex items-center gap-1.5 text-green-600">
                <span class="w-2 h-2 rounded-full bg-green-500"></span>
                {{ productConfig.in_stock_label }} ({{ currentStock }} disponibles)
              </span>
              <!-- Sobre pedido anticipado (solo recuerdos) -->
              <span v-else-if="isRecuerdo" class="flex items-center gap-1.5 text-amber-600">
                <span class="w-2 h-2 rounded-full bg-amber-400"></span>
                {{ productConfig.backorder_message }}
              </span>
              <!-- Agotado (productos normales) -->
              <span v-else class="flex items-center gap-1.5 text-red-600">
                <span class="w-2 h-2 rounded-full bg-red-500"></span>
                Agotado
              </span>
              <span v-if="product.freeShipping" class="flex items-center gap-1.5 text-primary-600">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"/>
                </svg>
                Envío gratis
              </span>
            </div>

            <!-- 🚚 Entrega estimada -->
            <div
              v-if="!loading && product && !isSoldOut"
              class="text-sm mb-4 px-4 py-3 rounded-xl border bg-primary-50/60 border-primary-100 text-primary-800"
            >
              <p class="flex items-center gap-2 font-semibold text-earth-900">
                <span class="text-lg leading-none">🚚</span>
                <span>
                  Entrega estimada
                  <template v-if="productDeliveryDeadlineText">el <strong class="whitespace-nowrap">{{ productDeliveryDeadlineText }}</strong></template>
                  <template v-else><strong class="whitespace-nowrap">próximos días hábiles</strong></template>
                </span>
              </p>
              <ul class="mt-2 space-y-1 text-[13px] leading-snug">
                <li v-if="isMadeToOrder">✨ <strong>Elaboración artesanal bajo pedido:</strong> Listo en 24-48 hrs hábiles</li>
                <li>🚚 <strong>Envío Express</strong> (1-2 días hábiles{{ isMadeToOrder ? ' tras elaboración' : '' }})</li>
                <li v-if="deliveryConfig.localPickupEnabled">📍 <strong>Recolección en sucursal o entrega local:</strong> Disponible en 24 hrs{{ isMadeToOrder ? ' tras elaboración' : '' }}</li>
              </ul>

              <!-- Aviso de envío gratis: el carrito vive en localStorage (solo
                   cliente), así que se envuelve en ClientOnly para que el SSR
                   no renderice nada distinto y no haya hydration mismatch.
                   La barra de progreso completa vive en el carrito (CartSidebar). -->
              <ClientOnly>
                <p
                  v-if="cart.hasItems"
                  class="mt-2 pt-2 border-t border-primary-100 text-[12px] leading-snug"
                  :class="freeShippingUnlocked ? 'text-green-700 font-semibold' : 'text-primary-700'"
                >
                  <template v-if="freeShippingUnlocked">🎉 ¡Tu carrito ya tiene envío gratis a domicilio!</template>
                  <template v-else>Te faltan <strong>${{ formatPrice(remainingForFreeShipping) }}</strong> para envío gratis a domicilio.</template>
                </p>
              </ClientOnly>
            </div>

            <!-- 🏷️ Badges de confianza dinámicos -->
            <div class="flex flex-wrap gap-2 mb-6">
              <!-- 🔥 Stock bajo -->
              <span v-if="currentStock > 0 && currentStock <= 5"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-600 text-xs font-semibold animate-pulse">
                🔥 {{ productConfig.low_stock_label.replace('X', currentStock) }}
              </span>
              <!-- 🆕 Producto nuevo -->
              <span v-if="isNewProduct"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-600 text-xs font-semibold">
                🆕 Nuevo
              </span>
              <!-- ⭐ Bestseller -->
              <span v-if="isBestseller"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-600 text-xs font-semibold">
                ⭐ Bestseller
              </span>
              <!-- 🎁 Envío gratis -->
              <span v-if="product.freeShipping"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-green-50 border border-green-200 text-green-600 text-xs font-semibold">
                🎁 Envío gratis
              </span>
              <!-- 💎 Artesanal -->
              <span v-if="product.artisanal"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-50 border border-purple-200 text-purple-600 text-xs font-semibold">
                💎 Hecho a mano
              </span>
            </div>

            <!-- 🎨 Personalización -->
            <div
              id="personalizacion"
              v-if="personalizationConfig?.enabled"
              class="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 mb-6"
            >
              <p class="text-sm font-semibold text-earth-900 mb-1 flex items-center gap-2">
                <span class="text-lg leading-none">🎨</span>
                <span>Personaliza tu pedido</span>
              </p>
              <p class="text-xs text-earth-500 mb-3">
                Este producto incluye personalización (tipografía, color y diseño).
                Tras tu pago te contactamos por WhatsApp para finalizarla.
              </p>

              <div v-for="(field, i) in personalizationConfig.textFields" :key="i" class="mb-3">
                <label class="block text-xs font-medium text-earth-700 mb-1">
                  {{ field.label }}
                </label>
                <input
                  v-model="personalizationForm.fields[i]"
                  type="text"
                  placeholder="Escribe aquí"
                  class="w-full px-3 py-2 rounded-lg border border-earth-200 bg-white focus:border-primary-400 outline-none transition-all text-sm"
                />
              </div>

              <div v-if="personalizationConfig.file?.enabled" class="mb-1">
                <label class="block text-xs font-medium text-earth-700 mb-1">
                  Adjunta tu diseño o arte (opcional)
                </label>

                <label class="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg border border-dashed border-earth-300 bg-white text-earth-600 hover:border-primary-400 hover:text-primary-700 cursor-pointer transition-colors text-sm">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                  </svg>
                  <span>{{ personalizationForm.fileName || 'Subir archivo' }}</span>
                  <input
                    ref="personalizationFileInput"
                    type="file"
                    :accept="personalizationFileAccept"
                    @change="onPersonalizationFile"
                    class="hidden"
                  />
                </label>

                <p class="text-xs text-earth-500 mt-1">{{ personalizationFileHint }}</p>

                <div v-if="personalizationForm.fileName" class="flex items-center gap-2 mt-1">
                  <span class="text-xs text-earth-600 truncate">📎 {{ personalizationForm.fileName }}</span>
                  <button type="button" @click="clearPersonalizationFile" class="text-[11px] text-red-500 hover:text-red-700 font-medium shrink-0">Quitar</button>
                </div>
              </div>

              <p v-if="personalizationError" class="text-xs text-red-600 mt-2">{{ personalizationError }}</p>

              <p class="text-xs text-earth-500 mt-2 pt-2 border-t border-amber-200">
                ¿Prefieres afinar los detalles antes de comprar?
                <a
                  :href="personalizationWhatsappLink"
                  target="_blank"
                  rel="noopener"
                  class="font-semibold text-green-700 hover:underline"
                >Escríbenos por WhatsApp</a>
              </p>
            </div>

            <!-- Botones de acción -->
            <div class="space-y-3">
              <!-- Cantidad / Formato de venta -->
              <div>
                <span class="text-sm font-semibold text-earth-700">Cantidad</span>

                <!-- Formato de venta fijo (ej. 12, 24, 48 pzas) -->
                <div v-if="quantityOptions.length >= 1" class="flex flex-wrap gap-2 mt-2">
                  <button
                    v-for="opt in quantityOptions"
                    :key="opt"
                    type="button"
                    @click="quantity = opt"
                    class="px-4 py-2 rounded-xl border text-sm font-semibold transition-colors"
                    :class="quantity === opt ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-earth-700 border-earth-200 hover:border-primary-300'"
                  >
                    {{ opt }} pzas
                  </button>
                </div>

                <!-- Cantidad libre con mínimo -->
                <div v-else class="mt-2">
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      @click="decrementQty"
                      :disabled="quantity <= minOrderQuantity"
                      class="w-10 h-11 flex items-center justify-center rounded-lg border border-earth-200 text-earth-500 hover:text-earth-700 disabled:opacity-30 transition-colors"
                      aria-label="Disminuir cantidad"
                    >−</button>
                    <input
                      v-model.number="quantity"
                      type="number"
                      :min="minOrderQuantity"
                      inputmode="numeric"
                      @blur="clampQuantity"
                      @change="clampQuantity"
                      class="w-24 h-11 text-center text-base font-bold text-earth-800 border border-earth-200 rounded-lg focus:border-primary-400 outline-none transition-all"
                      aria-label="Cantidad de piezas"
                    />
                    <button
                      type="button"
                      @click="incrementQty"
                      :disabled="!canIncrementQty"
                      class="w-10 h-11 flex items-center justify-center rounded-lg border border-earth-200 text-earth-500 hover:text-earth-700 disabled:opacity-30 transition-colors"
                      aria-label="Aumentar cantidad"
                    >+</button>
                  </div>
                  <p v-if="quantityError" class="text-xs text-red-600 mt-1">{{ quantityError }}</p>
                </div>

                <!-- Cálculo de monto por pieza (solo formato fijo) -->
                <div v-if="quantityOptions.length >= 1" class="mt-2 text-sm text-earth-700">
                  <p>
                    Monto por pieza:
                    <span class="font-bold text-earth-900">${{ formatPrice(activePrice) }}</span>
                  </p>
                  <p>
                    Total:
                    <span class="font-bold text-primary-700">${{ formatPrice(activePrice * quantity) }}</span> MXN
                  </p>
                </div>

                <p v-if="minOrderQuantity > 1 || product.packLabel" class="text-xs text-amber-600 mt-1">
                  📦 {{ product.packLabel || `Mínimo ${minOrderQuantity} piezas` }}
                </p>
              </div>

              <!-- Agregar al carrito -->
              <button
                @click="onPrimaryAction"
                class="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-4 px-6 rounded-2xl text-lg transition-all hover:shadow-xl hover:shadow-primary-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                :disabled="!isPurchasable"
              >
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"/>
                </svg>
                {{ buttonLabel }}
              </button>

              <!-- 🔒 Confianza de pago (solo compra directa; recuerdos se cotizan) -->
              <div v-if="!isRecuerdo" class="bg-earth-50/70 rounded-2xl p-4 border border-earth-100">
                <!-- Pago seguro -->
                <div class="flex items-center gap-3 mb-3">
                  <div class="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <svg class="w-5 h-5 text-green-600" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>
                    </svg>
                  </div>
                  <div>
                    <p class="text-sm font-semibold text-earth-800">Pago 100% seguro</p>
                    <p class="text-xs text-earth-500">Tus datos están protegidos con cifrado SSL</p>
                  </div>
                </div>

                <!-- Métodos de pago (Stripe: tarjetas de crédito/débito) -->
                <div class="flex flex-wrap items-center gap-1.5 mb-2">
                  <span class="inline-flex items-center px-2 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold text-gray-700">VISA</span>
                  <span class="inline-flex items-center px-2 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold text-gray-700">MasterCard</span>
                  <span class="inline-flex items-center px-2 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold text-gray-700">AMEX</span>
                  <span class="inline-flex items-center px-2 py-1 bg-primary-50 border border-primary-200 rounded-lg text-[10px] font-bold text-primary-700">MSI</span>
                </div>

                <!-- Meses sin intereses -->
                <p class="text-[11px] text-earth-500 mb-3">
                  💳 Meses sin intereses con tarjetas de crédito participantes (Visa/Mastercard). Consulta la disponibilidad al momento de pagar, según tu monto.
                </p>

                <!-- Garantías -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-earth-100">
                  <div class="flex items-center gap-2">
                    <svg class="w-4 h-4 text-primary-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"/>
                    </svg>
                    <span class="text-[11px] text-earth-600">Envío a todo México</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <svg class="w-4 h-4 text-primary-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                    </svg>
                    <span class="text-[11px] text-earth-600">Devoluciones fáciles</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <svg class="w-4 h-4 text-primary-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
                    </svg>
                    <span class="text-[11px] text-earth-600">Compra protegida</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Mayoreo / cotización B2B (debajo de la compra para no opacar el carrito) -->
            <div class="mt-8 rounded-2xl border border-primary-100 bg-primary-50/50 p-5">
              <div class="flex items-center gap-2 mb-2">
                <h3 class="text-sm font-bold text-primary-800 uppercase tracking-wide">Precio negocio</h3>
              </div>
              <p class="text-sm text-earth-600 mb-4">
                ¿Compras por volumen, para tu negocio o un evento? Cotiza con nosotros.
              </p>
              <NuxtLink
                to="/b2b"
                class="inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:shadow-lg hover:shadow-primary-200 active:scale-95"
              >
                Cotizar mayoreo
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5-5 5m5-5H6" />
                </svg>
              </NuxtLink>
            </div>

            <!-- Características -->
            <div v-if="product.features && product.features.length > 0" class="mt-10 border-t border-earth-100 pt-8">
              <h3 class="text-lg font-semibold text-earth-800 mb-4">Características</h3>
              <ul class="space-y-3">
                <li v-for="(feature, i) in product.features" :key="i" class="flex items-start gap-3 text-earth-600">
                  <svg class="w-5 h-5 text-primary-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                  </svg>
                  <span>{{ feature }}</span>
                </li>
              </ul>
            </div>

            <!-- SKU y GTIN (usa los de la variante seleccionada si existe) -->
            <div class="mt-8 pt-6 border-t border-earth-100">
              <div class="flex flex-wrap gap-6 text-xs text-earth-400">
                <span v-if="activeSku">SKU: {{ activeSku }}</span>
                <span v-if="activeGtin">GTIN: {{ activeGtin }}</span>
                <span v-if="product.brand">Marca: {{ product.brand }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 🎉 Toast de confirmación al agregar al carrito -->
      <Teleport to="body">
        <Transition
          enter-from-class="opacity-0 translate-y-4"
          enter-active-class="transition-all duration-300"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition-all duration-200"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 translate-y-4"
        >
          <div
            v-if="showAddToast && toastProduct"
            class="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md"
          >
            <div class="bg-white rounded-2xl shadow-2xl border border-earth-100 p-4 flex items-center gap-4">
              <!-- Miniatura del producto -->
              <div class="w-14 h-14 rounded-xl overflow-hidden bg-earth-50 flex-shrink-0">
                <img
                  v-if="toastProduct.image"
                  :src="useOptimizedImage(toastProduct.image, { width: 200, quality: 80 })"
                  :alt="toastProduct.name"
                  class="w-full h-full object-cover"
                />
                <div v-else class="w-full h-full flex items-center justify-center text-earth-300 text-xl">📦</div>
              </div>

              <!-- Info -->
              <div class="flex-1 min-w-0">
                <p class="text-sm font-bold text-green-600 flex items-center gap-1.5">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                  </svg>
                  ¡Agregado al carrito!
                </p>
                <p class="text-xs text-earth-500 truncate">{{ toastProduct.name }}</p>
                <p v-if="toastProduct.variant" class="text-[11px] text-earth-400">{{ toastProduct.variant.name }}</p>
              </div>

              <!-- Acciones -->
              <div class="flex flex-col gap-1.5 flex-shrink-0">
                <button
                  @click="navigateTo('/checkout')"
                  class="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-lg transition-all whitespace-nowrap"
                >
                  Ver carrito
                </button>
                <button
                  @click="showAddToast = false"
                  class="px-3 py-1.5 text-earth-500 hover:text-earth-700 text-xs font-medium rounded-lg transition-all whitespace-nowrap"
                >
                  Seguir viendo
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </Teleport>

      <!-- Reseñas del producto -->
      <section v-if="product" id="reseñas" class="py-16 mt-8 border-t border-earth-100 bg-white/50 scroll-mt-24">
        <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 class="text-2xl font-serif font-bold text-earth-900 mb-8 text-center">
            Reseñas de clientes
          </h2>

          <!-- Resumen superior -->
          <div v-if="product.reviewCount > 0" class="text-center mb-10">
            <div class="flex items-center justify-center gap-1 mb-2">
              <svg
                v-for="i in 5"
                :key="i"
                class="w-6 h-6"
                :class="i <= Math.round(product.avgRating) ? 'text-amber-400' : 'text-earth-200'"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.163c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.539 1.118l-3.367-2.447a1 1 0 00-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.363-1.118L2.062 9.385c-.783-.57-.38-1.81.588-1.81h4.163a1 1 0 00.95-.69l1.286-3.958z"/>
              </svg>
            </div>
            <p class="text-4xl font-bold text-earth-900">{{ formatRating(product.avgRating) }}</p>
            <p class="text-earth-500 mt-1">
              {{ formatRating(product.avgRating) }} de 5 · Basado en {{ product.reviewCount }} {{ product.reviewCount === 1 ? 'reseña' : 'reseñas' }}
            </p>
          </div>

          <!-- Listado de reseñas -->
          <div v-if="product.reviewCount > 0" class="space-y-4">
            <div
              v-for="review in product.reviews"
              :key="review.id"
              class="bg-white border border-earth-100 rounded-2xl p-5 shadow-sm"
            >
              <div class="flex items-center gap-1 mb-2">
                <svg
                  v-for="i in 5"
                  :key="i"
                  class="w-4 h-4"
                  :class="i <= Math.round(review.rating) ? 'text-amber-400' : 'text-earth-200'"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.163c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.539 1.118l-3.367-2.447a1 1 0 00-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.363-1.118L2.062 9.385c-.783-.57-.38-1.81.588-1.81h4.163a1 1 0 00.95-.69l1.286-3.958z"/>
                </svg>
              </div>
              <p class="text-earth-700 leading-relaxed">{{ review.comment }}</p>
              <div class="mt-3 flex items-center justify-between flex-wrap gap-2">
                <div class="flex items-center gap-2">
                  <span class="font-semibold text-earth-800 text-sm">{{ review.name }}</span>
                  <span v-if="review.verifiedPurchase" class="inline-flex items-center gap-1 text-[11px] font-medium text-green-600 bg-green-50 border border-green-100 rounded-full px-2 py-0.5">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                    </svg>
                    Compra verificada
                  </span>
                </div>
                <time class="text-xs text-earth-400">{{ formatDate(review.createdAt) }}</time>
              </div>
            </div>
          </div>

          <!-- Estado vacío -->
          <div v-else class="text-center py-8">
            <p class="text-earth-500">
              Aún no hay reseñas para este producto. ¡Sé el primero en compartir tu experiencia al recibir tu pedido!
            </p>
          </div>

          <!-- Formulario de reseña (abierto a visitantes) -->
          <div class="mt-10 border-t border-earth-100 pt-8">
            <div v-if="reviewForm.submitted" class="text-center py-6">
              <p class="text-3xl mb-3">✅</p>
              <h3 class="text-lg font-serif font-bold text-earth-900">¡Gracias por tu reseña!</h3>
              <p class="text-earth-500 text-sm mt-1">La revisaremos y la publicaremos en cuanto la aprobemos.</p>
            </div>

            <form v-else @submit.prevent="submitReview" class="bg-earth-50/60 border border-earth-100 rounded-2xl p-6 space-y-4">
              <h3 class="font-serif font-bold text-earth-900 text-lg">Deja tu reseña</h3>
              <p class="text-xs text-earth-500 -mt-2">Tu reseña se publica después de ser aprobada. No se permiten enlaces.</p>

              <!-- Honeypot anti-spam: no quitar -->
              <input v-model="reviewForm.website" type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-medium text-earth-700 mb-1">Tu nombre *</label>
                  <input
                    v-model="reviewForm.name"
                    type="text"
                    required
                    maxlength="100"
                    placeholder="Ej. Mariana"
                    class="w-full px-4 py-2.5 rounded-xl border border-earth-200 bg-white text-sm focus:outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
                  />
                </div>
                <div>
                  <label class="block text-xs font-medium text-earth-700 mb-1">Correo (opcional)</label>
                  <input
                    v-model="reviewForm.email"
                    type="email"
                    maxlength="254"
                    placeholder="tucorreo@ejemplo.com"
                    class="w-full px-4 py-2.5 rounded-xl border border-earth-200 bg-white text-sm focus:outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium text-earth-700 mb-1">Calificación *</label>
                <div class="flex items-center gap-1">
                  <button
                    v-for="i in 5"
                    :key="i"
                    type="button"
                    @click="reviewForm.rating = i"
                    class="focus:outline-none"
                    :aria-label="`${i} estrellas`"
                  >
                    <svg
                      class="w-8 h-8 transition-colors"
                      :class="i <= reviewForm.rating ? 'text-amber-400' : 'text-earth-200'"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.163c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.539 1.118l-3.367-2.447a1 1 0 00-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.363-1.118L2.062 9.385c-.783-.57-.38-1.81.588-1.81h4.163a1 1 0 00.95-.69l1.286-3.958z"/>
                    </svg>
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium text-earth-700 mb-1">Tu experiencia *</label>
                <textarea
                  v-model="reviewForm.comment"
                  required
                  minlength="5"
                  maxlength="2000"
                  rows="4"
                  placeholder="Cuéntanos qué te pareció..."
                  class="w-full px-4 py-3 rounded-xl border border-earth-200 bg-white text-sm focus:outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-100 resize-none"
                ></textarea>
              </div>

              <p v-if="reviewForm.error" class="text-sm text-red-600">{{ reviewForm.error }}</p>

              <button
                type="submit"
                :disabled="reviewForm.sending"
                class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-semibold px-6 py-3 rounded-full text-sm transition-all"
              >
                {{ reviewForm.sending ? 'Enviando…' : 'Enviar reseña' }}
              </button>
            </form>
          </div>
        </div>
      </section>

      <!-- Productos relacionados -->
      <section v-if="relatedProducts.length > 0" class="bg-earth-50/50 py-16 mt-8">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 class="text-2xl font-serif font-bold text-earth-900 mb-8 text-center">
            Productos relacionados
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <ProductCard
              v-for="rp in relatedProducts"
              :key="rp.id"
              :product-name="rp.name"
              :subtitle="rp.subtitle"
              :short-description="rp.description || ''"
              :image-url="rp.image"
              :amazon-link="rp.amazonLink"
              :product-slug="rp.slug"
              :price="rp.price"
              :compare-at-price="rp.compareAtPrice"
              :price-from="rp.priceFrom"
              :has-price-range="rp.hasPriceRange"
              :product-id="rp.id"
              :sku="rp.sku"
              :variants="rp.variants"
              :is-kit="rp.isKit"
              :badge="rp.badge"
              :is-featured="rp.isFeatured"
              :is-seasonal="rp.isSeasonal"
              :prep-days-min="rp.prepDaysMin"
              :prep-days-max="rp.prepDaysMax"
              :min-order-quantity="rp.minOrderQuantity"
              :requires-personalization="!!rp.personalization?.enabled"
              :avg-rating="rp.avgRating"
              :review-count="rp.reviewCount"
            />
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { badgeLabel, badgeClass } from '~/composables/useBadge'

const route = useRoute()
const supabase = useNuxtApp().$supabase
const cart = useCartStore()
const { remainingForFreeShipping, freeShippingUnlocked } = useShipping()

// Utilidades compartidas de fragancia (notas, experiencia).
// Auto-importadas desde composables/useFragrance.ts:
// const fragranceOfVariant = (v: any) => ...  → disponible como import automático

const error = ref(false)

// Carga el producto en SSR y se hidrata en el cliente (sin refetch al montar).
// La clave es dinámica por slug para permitir navegación entre productos.
const {
  data: productData,
  pending: loading,
} = useAsyncData(
  () => `product-${route.params.slug}`,
  async () => {
    const data = await $fetch(`/api/products/${route.params.slug}`)
    return data?.product || null
  },
  { watch: [() => route.params.slug], default: () => null },
)

// Derivado del async data para que SSR renderice producto, título y OG sin
// depender de un watcher (que corre tarde para el head en el servidor).
const product = computed(() => productData.value || null)
const selectedVariant = ref(null)

// Descripción colapsable: se corta a 10rem (160px, lo mismo que max-h-40) con
// un degradado y el resto se despliega con el botón, para no empujar el
// selector de cantidad ni "Agregar al carrito".
const DESCRIPTION_COLLAPSED_PX = 160
const descEl = ref(null)
const descriptionExpanded = ref(false)
const descMeasured = ref(false)
const descOverflows = ref(false)

const descriptionFullText = computed(() =>
  [product.value?.description, product.value?.longDescription].filter(Boolean).join('\n\n')
)

// Estimación solo para el render del servidor, donde no hay DOM que medir.
const descLengthEstimate = computed(() => descriptionFullText.value.length > 350)

// ¿Hay que ofrecer el botón? En cuanto se puede medir manda el DOM real, así
// no aparece un "Ver más" en descripciones que caben enteras en el resumen.
const descriptionIsCollapsible = computed(() =>
  descMeasured.value ? descOverflows.value : descLengthEstimate.value
)
const isDescriptionCollapsed = computed(() =>
  descriptionIsCollapsible.value && !descriptionExpanded.value
)

// scrollHeight siempre reporta la altura completa del contenido, esté o no
// aplicado el max-height, así que sirve igual con la descripción abierta.
function measureDescription() {
  const el = descEl.value
  if (!el) return
  descOverflows.value = el.scrollHeight > DESCRIPTION_COLLAPSED_PX + 4
  descMeasured.value = true
}

function toggleDescription() {
  descriptionExpanded.value = !descriptionExpanded.value
}

let descObserver = null

onMounted(() => {
  measureDescription()
  if (descEl.value && typeof ResizeObserver !== 'undefined') {
    descObserver = new ResizeObserver(measureDescription)
    descObserver.observe(descEl.value)
  }
})

onBeforeUnmount(() => descObserver?.disconnect())

// Al cambiar de producto (misma ruta, otro slug) se vuelve a medir el bloque.
watch(descriptionFullText, async () => {
  descriptionExpanded.value = false
  await nextTick()
  measureDescription()
})


// 📊 Facebook Pixel - ViewContent (se dispara cuando carga el producto)
// y 📈 Google Ads - View Item (una vez por producto visto).
let lastGoogleViewItemKey = ''
watch(product, (p) => {
  if (!import.meta.client) return
  if (p?.id) {
    trackFbEvent('ViewContent', {
      content_ids: [p.sku || p.id],
      content_name: p.name,
      content_type: 'product',
      value: Number(p.price) || undefined,
      currency: 'MXN',
    })

    // 📈 Google Ads - conversión "Google Shopping App View Item".
    // Precio real de la variante activa (fallback al precio del producto).
    // El guard evita duplicados por doble montaje / re-set del mismo producto.
    const viewItemKey = p.slug || p.id
    if (viewItemKey && lastGoogleViewItemKey !== viewItemKey) {
      lastGoogleViewItemKey = viewItemKey
      const variantPrice = selectedVariant.value?.price != null
        ? Number(selectedVariant.value.price)
        : Number(p.price) || 0
      try {
        const gtag = window.gtag
        if (typeof gtag === 'function') {
          gtag('event', 'conversion', {
            send_to: 'AW-16871775485/vrkACKfA2KEaEP25i-0-',
            value: variantPrice || 0,
            currency: 'MXN',
          })
        }
      } catch (e) {
        console.warn('Google Ads ViewItem conversion error:', e)
      }
    }
  }
}, { immediate: true })

// Distintivo del producto (badge manual o "Best Seller" si es destacado).
const productBadge = computed(() => badgeLabel(product.value?.badge, product.value?.isFeatured))
const productBadgeClass = computed(() => badgeClass(productBadge.value))

// Configuración editable de la página de producto (desde site_config key "product_page").
// Permite personalizar mensajes de stock / sobre pedido desde el panel admin.
const productConfig = reactive({
  backorder_message: 'Preparación sobre pedido: se elabora artesanalmente en taller (3-4 días), puede tardar más según demanda',
  backorder_button_label: 'Agregar al carrito (sobre pedido)',
  in_stock_label: 'En stock',
  low_stock_label: '¡Solo quedan X!',
})

// Config de entrega estimada (site_config "delivery_estimates"). Es la misma
// que usa el carrito; alimenta la fecha, el rango de envío y la hora de corte.
const deliveryConfig = reactive({ ...DEFAULT_DELIVERY_CONFIG })

// Cargar configuración editable desde site_config
async function loadProductConfig() {
  try {
    if (!supabase) return
    const { data, error } = await supabase
      .from('site_config')
      .select('value')
      .eq('key', 'product_page')
      .single()
    if (error) throw error
    if (data?.value) {
      Object.assign(productConfig, data.value)
    }
  } catch (e) {
    console.warn('Usando configuración por defecto de la página de producto:', e.message)
  }
}

async function loadDeliveryConfigFromDB() {
  const cfg = await loadDeliveryConfig()
  Object.assign(deliveryConfig, cfg)
}

// 🎉 Toast de confirmación al agregar al carrito
const showAddToast = ref(false)
const toastProduct = ref(null)
const toastTimer = ref(null)

// ===== Galería del PRODUCTO físico (independiente del aroma) =====
// Únicamente las imágenes reales del producto (presentación/envase/escenas).
// El aroma NO aporta imágenes aquí: su propio material gráfico se muestra en la
// tarjeta contextual del aroma (columna derecha), sin contaminar esta galería.
// Imágenes rotas detectadas en tiempo real: se ocultan de la galería para que
// el cliente nunca vea una imagen caída.
const brokenImageKeys = ref(new Set())

const productGalleryImages = computed(() => {
  if (!product.value) return []
  const list = []
  const images = (product.value.images || []).filter(Boolean)
  if (images.length > 0) {
    images.forEach((img, i) => {
      list.push({
        key: `product-${img.id || i}`,
        url: img.url,
        alt: img.altText || product.value.name,
      })
    })
  } else if (product.value.image) {
    list.push({ key: 'product-main', url: product.value.image, alt: product.value.name })
  }
  return list.filter(img => !brokenImageKeys.value.has(img.key))
})

// Si se ocultan imágenes rotas, mantener el índice activo dentro de rango.
watch(() => productGalleryImages.value.length, (len) => {
  if (!len) {
    activeGalleryIndex.value = 0
  } else if (activeGalleryIndex.value >= len) {
    activeGalleryIndex.value = len - 1
  }
})

// Índice activo en la galería del producto
const activeGalleryIndex = ref(0)

// Indica si la imagen principal mostrada es la foto propia de la variante
// (aroma) seleccionada, en lugar de una imagen del producto físico.
const showingVariantImage = ref(false)

// Imagen activa de la galería:
//  - Si la variante seleccionada tiene foto propia (imageUrl), se muestra esa
//    foto como imagen principal (Opción A). Al hacer clic en una miniatura del
//    producto se vuelve a la galería física.
//  - En caso contrario, se muestra la imagen del producto en activeGalleryIndex.
const activeImage = computed(() => {
  if (showingVariantImage.value && selectedVariant.value?.imageUrl) {
    return selectedVariant.value.imageUrl
  }
  return productGalleryImages.value[activeGalleryIndex.value]?.url || product.value?.image || null
})

// Alt de la imagen activa
const activeImageAlt = computed(() => {
  if (showingVariantImage.value && selectedVariant.value?.imageUrl) {
    return `${product.value?.name || ''} · ${selectedVariant.value.name || 'aroma'}`
  }
  return productGalleryImages.value[activeGalleryIndex.value]?.alt || product.value?.name || ''
})

// Al seleccionar una imagen de la galería del producto físico, se sale de la
// vista de la foto de la variante y se muestra la imagen elegida del producto.
function selectGalleryImage(index) {
  if (productGalleryImages.value[index]) {
    showingVariantImage.value = false
    activeGalleryIndex.value = index
  }
}

function nextImage() {
  const total = productGalleryImages.value.length
  if (!total) return
  showingVariantImage.value = false
  activeGalleryIndex.value = (activeGalleryIndex.value + 1) % total
}

function prevImage() {
  const total = productGalleryImages.value.length
  if (!total) return
  showingVariantImage.value = false
  activeGalleryIndex.value = (activeGalleryIndex.value - 1 + total) % total
}

// Marca una imagen como rota (la oculta de la galería) sin romper el carrito.
function markImageBroken(key) {
  if (!key || brokenImageKeys.value.has(key)) return
  const next = new Set(brokenImageKeys.value)
  next.add(key)
  brokenImageKeys.value = next
}

function onMainImageError() {
  // Si la foto rota es la de la variante (aroma), volvemos a la galería física.
  if (showingVariantImage.value) {
    showingVariantImage.value = false
    return
  }
  // Solo se oculta la imagen rota si hay otra disponible. Nunca se deja la
  // galería vacía: un fallo puntual de red en móvil no debe borrar la foto.
  if (productGalleryImages.value.length > 1) {
    const key = productGalleryImages.value[activeGalleryIndex.value]?.key
    if (key) markImageBroken(key)
  }
}

// ===== Gestos de deslizamiento (swipe) en la galería =====
// Funciona con dedo (móvil) y con arrastre de mouse (escritorio). El eje
// vertical queda libre para el scroll de la página (touch-pan-y en el contenedor).
let swipeStartX = null
let swipeStartY = null
let swiping = false

function onGalleryPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (productGalleryImages.value.length < 2) return
  swiping = true
  swipeStartX = e.clientX
  swipeStartY = e.clientY
}

function onGalleryPointerUp(e) {
  if (!swiping) return
  swiping = false
  if (swipeStartX === null || swipeStartY === null) return
  const dx = e.clientX - swipeStartX
  const dy = e.clientY - swipeStartY
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
    dx < 0 ? nextImage() : prevImage()
  }
  swipeStartX = null
  swipeStartY = null
}

function onGalleryPointerCancel() {
  swiping = false
  swipeStartX = null
  swipeStartY = null
}

// Al seleccionar una variante (aroma):
//  - Si la variante tiene foto propia (imageUrl), se muestra como imagen
//    principal de la galería (sin tocar la tarjeta de experiencia olfativa).
//  - Si no tiene foto propia, se mantiene la galería del producto físico.
function selectVariant(variant) {
  selectedVariant.value = variant
  if (variant?.imageUrl) {
    showingVariantImage.value = true
  } else {
    showingVariantImage.value = false
  }
}

// ===== Modelo flexible de variantes (dimensiones) =====
// Detecta si el producto usa el modelo flexible (variantes con optionType1)
// en lugar del modelo legacy (solo aroma).
const isFlexibleVariants = computed(() => {
  const variants = product.value?.variants || []
  return variants.some(v => v.optionType1)
})

// Dimensiones del producto flexible (ej. [{type:'Aroma', values:[...]}, {type:'Tamaño', values:[...]}])
const flexibleDimensions = computed(() => {
  const variants = product.value?.variants || []
  if (!isFlexibleVariants.value) return []

  const dims = []
  const seen1 = new Set()
  const seen2 = new Set()

  variants.forEach(v => {
    if (v.optionType1 && !seen1.has(v.optionValue1)) {
      seen1.add(v.optionValue1)
      if (!dims[0]) dims[0] = { type: v.optionType1, values: [] }
      dims[0].values.push(v.optionValue1)
    }
    if (v.optionType2 && !seen2.has(v.optionValue2)) {
      seen2.add(v.optionValue2)
      if (!dims[1]) dims[1] = { type: v.optionType2, values: [] }
      dims[1].values.push(v.optionValue2)
    }
  })

  return dims
})

// Valores seleccionados de cada dimensión (para el modelo flexible)
const selectedDim1 = ref(null)
const selectedDim2 = ref(null)

// Encontrar la variante que coincide con los valores seleccionados de las
// dimensiones. Con 2 dimensiones, se exige que AMBAS estén seleccionadas; si
// falta una, no se devuelve variante (evita mostrar precio/stock revueltos).
function findFlexibleVariant() {
  const variants = product.value?.variants || []
  const hasDim2 = flexibleDimensions.value.length > 1
  return variants.find(v => {
    const match1 = v.optionValue1 === selectedDim1.value
    const match2 = hasDim2 ? (v.optionValue2 === selectedDim2.value) : true
    return match1 && match2
  }) || null
}

// Al seleccionar un valor de la dimensión 1
function selectDim1(value) {
  selectedDim1.value = value
  // Si hay dimensión 2, reiniciar su selección (porque cambió la combinación)
  if (flexibleDimensions.value.length > 1) {
    selectedDim2.value = null
  }
  const v = findFlexibleVariant()
  if (v) {
    selectVariant(v)
  } else {
    selectedVariant.value = null
    showingVariantImage.value = false
  }
}

// Al seleccionar un valor de la dimensión 2
function selectDim2(value) {
  selectedDim2.value = value
  const v = findFlexibleVariant()
  if (v) {
    selectVariant(v)
  } else {
    selectedVariant.value = null
    showingVariantImage.value = false
  }
}

// Inicializar selección flexible desde una variante
function initFlexibleSelection(variant) {
  if (!variant) return
  selectedDim1.value = variant.optionValue1 || null
  selectedDim2.value = variant.optionValue2 || null
}

// ===== 🌸 Experiencia olfativa de la variante seleccionada =====
// Etiquetas legibles de la familia olfativa del aroma (mismas 4 que en la Guía)
const FAMILY_LABELS = {
  floral: 'Floral',
  oriental: 'Oriental',
  amaderada: 'Amaderada',
  citrica: 'Cítrica',
}
function familyLabel(k) {
  if (!k) return ''
  return FAMILY_LABELS[k] || k
}

// Deriva la información del perfil aromático vinculado (notas, experiencia,
// emoji) para mostrarlas junto al selector de aroma. Las mismas notas que
// aparecen en el catálogo ("Explora por aroma").
const selectedFragrance = computed(() => {
  if (!selectedVariant.value) return null
  const frag = fragranceOfVariant(selectedVariant.value)
  if (frag) return frag
  // Los kits no tienen ficha de aroma propia: sus componentes sí la traen.
  if (product.value?.isKit) return null
  // Fallback: si la variante no está vinculada a un perfil, derivar de su nombre
  return {
    id: selectedVariant.value.id,
    name: selectedVariant.value.name,
    emoji: '🌸',
    subtitle: '',
    description: '',
    experience: '',
    notes: '',
    notesList: [],
    hotelReference: '',
    image: selectedVariant.value.imageUrl || null,
    slug: '',
  }
})

// Precio activo: prioriza el precio de la variante seleccionada
const activePrice = computed(() => {
  if (selectedVariant.value?.price != null) {
    return selectedVariant.value.price
  }
  return product.value?.price || 0
})

// Compare-at price activo
const activeCompareAtPrice = computed(() => {
  if (selectedVariant.value?.compareAtPrice != null) {
    return selectedVariant.value.compareAtPrice
  }
  return product.value?.compareAtPrice || null
})

// Precios propios de las variantes (solo valores numéricos válidos)
const variantPrices = computed(() =>
  (product.value?.variants || [])
    .map(v => Number(v.price))
    .filter(p => Number.isFinite(p) && p >= 0)
)

// Precio mínimo entre las variantes (base para el "desde")
const minVariantPrice = computed(() => {
  const prices = variantPrices.value
  return prices.length ? Math.min(...prices) : (product.value?.price || 0)
})

// ¿Existe un rango de precios entre variantes? (justifica mostrar "desde")
const hasVariantPriceRange = computed(() => {
  const prices = variantPrices.value
  if (prices.length < 2) return false
  return Math.min(...prices) !== Math.max(...prices)
})

// SKU activo: cuando el producto tiene variantes, el SKU es SOLO por variante
// (el SKU general del producto no se muestra como SKU del producto).
const activeSku = computed(() => {
  if ((product.value?.variants?.length || 0) > 0) {
    return selectedVariant.value?.sku || ''
  }
  return product.value?.sku || ''
})

// GTIN activo: misma regla que el SKU (solo por variante si hay variantes).
const activeGtin = computed(() => {
  if ((product.value?.variants?.length || 0) > 0) {
    return selectedVariant.value?.gtin || ''
  }
  return product.value?.gtin || ''
})

// Descuento porcentual (usa precio activo y compare-at activo)
const activeDiscountPercent = computed(() => {
  if (!activeCompareAtPrice.value) return 0
  const base = Number(activeCompareAtPrice.value)
  if (base <= 0) return 0
  const diff = base - Number(activePrice.value)
  return Math.round((diff / base) * 100)
})

// Stock de una variante concreta (0 si no hay dato). Se usa para marcar
// visualmente las variantes agotadas en el selector sin bloquear su selección.
function variantStock(variant) {
  return Number(variant?.stock) || 0
}

// Stock actual: el de la variante seleccionada si existe, si no el general
const currentStock = computed(() => {
  if (!product.value) return 0
  if (selectedVariant.value && selectedVariant.value.stock !== undefined) {
    return selectedVariant.value.stock
  }
  return product.value.stock
})

// ===== 📦 Mínimo de compra y 🎨 personalización =====
const quantityOptions = computed(() =>
  (product.value?.quantityOptions || [])
    .map(n => Number(n))
    .filter(n => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b)
)

const minOrderQuantity = computed(() =>
  quantityOptions.value.length
    ? quantityOptions.value[0]
    : Math.max(1, Number(product.value?.minOrderQuantity) || 1)
)

const personalizationConfig = computed(() => product.value?.personalization || null)
const personalizationForm = reactive({ fields: {}, fileName: '', fileData: '' })
const personalizationError = ref('')
const personalizationFileInput = ref(null)

const personalizationFileAccept = computed(() => {
  const types = personalizationConfig.value?.file?.types || ['image']
  return types
    .map(t => (t === 'image' ? 'image/*' : t === 'pdf' ? 'application/pdf' : ''))
    .filter(Boolean)
    .join(',') || '*'
})

const personalizationFileHint = computed(() => {
  const cfg = personalizationConfig.value?.file
  if (!cfg?.enabled) return ''
  const labels = (cfg.types || ['image', 'pdf'])
    .map(t => (t === 'image' ? 'JPG/PNG' : t === 'pdf' ? 'PDF' : t.toUpperCase()))
    .join(' o ')
  const maxMb = cfg.maxMb || 10
  return `Formatos: ${labels} · Peso máximo: ${maxMb} MB.`
})

function onPersonalizationFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  const maxMb = personalizationConfig.value?.file?.maxMb || 10
  if (file.size > maxMb * 1024 * 1024) {
    personalizationError.value = `El archivo excede el tamaño máximo de ${maxMb} MB.`
    e.target.value = ''
    return
  }
  personalizationError.value = ''
  personalizationForm.fileName = file.name
  const reader = new FileReader()
  reader.onload = () => { personalizationForm.fileData = String(reader.result || '') }
  reader.readAsDataURL(file)
}

function clearPersonalizationFile() {
  personalizationForm.fileName = ''
  personalizationForm.fileData = ''
  personalizationError.value = ''
  if (personalizationFileInput.value) personalizationFileInput.value.value = ''
}

// Enlace de WhatsApp con el resumen de personalización precargado
const personalizationWhatsappLink = computed(() => {
  const p = product.value
  if (!p) return WHATSAPP_URL()
  const lines = [
    `Hola 👋, quiero personalizar: ${p.name}`,
    `Cantidad: ${quantity.value} piezas`,
  ]
  const cfg = personalizationConfig.value
  for (let i = 0; i < (cfg?.textFields || []).length; i++) {
    const val = String(personalizationForm.fields[i] || '').trim()
    if (val) lines.push(`${cfg.textFields[i].label}: ${val}`)
  }
  lines.push(
    personalizationForm.fileName
      ? `Ya tengo diseño (${personalizationForm.fileName})`
      : 'Aún no tengo diseño, necesito ayuda con la personalización.'
  )
  return whatsappLinkWithMessage(lines.join('\n'))
})

function resetPersonalization() {
  personalizationForm.fields = {}
  personalizationForm.fileName = ''
  personalizationForm.fileData = ''
  personalizationError.value = ''
  if (personalizationFileInput.value) personalizationFileInput.value.value = ''
}

// ===== 🚚 Entrega estimada (página de producto) =====
// Solo los recuerdos se elaboran "sobre pedido anticipado"; el resto, sin
// stock, queda agotado y no se puede comprar.
const isRecuerdo = computed(() => product.value?.categorySlug === 'recuerdos')
const isSoldOut = computed(() => currentStock.value <= 0 && !isRecuerdo.value)
const isMadeToOrder = computed(() => currentStock.value <= 0 && isRecuerdo.value)

// Stock vendible (null para recuerdos = sin límite) y lo ya agregado en el carrito.
const availableStock = computed(() =>
  isRecuerdo.value ? null : (Number(currentStock.value) || 0)
)
const inCartQty = computed(() => {
  const cartStore = useCartStore()
  const variantId = selectedVariant.value?.id ?? null
  return cartStore.quantityInCart(product.value?.id || '', variantId)
})
const remainingStock = computed(() =>
  availableStock.value == null ? null : Math.max(0, availableStock.value - inCartQty.value)
)

// Reloj local para recalcular la fecha en cliente. Arranca en null para que
// servidor y cliente rendericen lo mismo durante la hidratación (sin fecha
// hasta montar); se llena en onMounted y se refresca cada 30s para reflejar
// el corte de las 13:00.
const nowTick = ref(null)
let deliveryTickTimer = null

// Bajo pedido: 2 días hábiles de elaboración + 1-2 días de envío express.
// Con stock: se envía directo (1-2 días hábiles).
const productDelivery = computed(() => {
  if (!nowTick.value) return null
  return estimateDelivery({ now: nowTick.value, isBackorder: isMadeToOrder.value }, { ...deliveryConfig })
})
const productDeliveryDeadlineText = computed(() =>
  productDelivery.value ? formatDeliveryDeadline(productDelivery.value) : ''
)

// ¿Se puede comprar? Solo si hay stock o es recuerdo (sobre pedido anticipado).
// Con 2 dimensiones, se requiere que ambas estén seleccionadas (variante válida).
const isPurchasable = computed(() => {
  if (!product.value) return false
  if (isSoldOut.value) return false
  const dims = flexibleDimensions.value
  if (dims.length > 1 && (!selectedDim1.value || !selectedDim2.value)) return false
  // Límite de stock: no comprar más de lo disponible (descontando el carrito).
  if (remainingStock.value != null && quantity.value > remainingStock.value) return false
  return true
})

// 🏷️ Badges de confianza
// ¿Es un producto nuevo? (creado hace menos de 30 días)
const isNewProduct = computed(() => {
  if (!product.value?.created_at) return false
  // Sin nowTick (antes de montar) devolvemos false: así el SSR y el primer
  // render del cliente coinciden y no hay hydration mismatch por la hora.
  if (!nowTick.value) return false
  const created = new Date(product.value.created_at)
  const now = nowTick.value
  const daysDiff = (now - created) / (1000 * 60 * 60 * 24)
  return daysDiff <= 30
})

// ¿Es un bestseller? (más de 50 ventas o marcado como tal)
const isBestseller = computed(() => {
  if (!product.value) return false
  // Si el producto tiene un campo sales_count o is_bestseller
  if (product.value.is_bestseller) return true
  if (product.value.sales_count && product.value.sales_count >= 50) return true
  return false
})

// Texto del botón según estado
const buttonLabel = computed(() => {
  if (!product.value) return 'Agregar al carrito'
  if (isRecuerdo.value) return 'Solicitar cotización'
  if (isSoldOut.value) return 'Agotado'
  if (currentStock.value > 0) return 'Agregar al carrito'
  return productConfig.backorder_button_label || 'Agregar al carrito (sobre pedido)'
})

// Acción principal: los recuerdos van a cotización (B2B), el resto al carrito.
function onPrimaryAction() {
  if (isRecuerdo.value) {
    return navigateTo('/b2b')
  }
  addToCart()
}

// Productos relacionados (misma categoría)
const relatedProducts = ref([])

// Formatear precio
function formatPrice(price) {
  return Number(price).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Formatear calificación promedio (1 decimal, ej. 4.9)
function formatRating(rating) {
  return Number(rating).toFixed(1)
}

// Formatear fecha de reseña (es-MX, ej. "15 de marzo de 2025"). Timezone
// fija para que el SSR (UTC) y el navegador (México) produzcan la misma fecha
// y no haya hydration mismatch en fechas cercanas a medianoche.
const reviewDateFormat = new Intl.DateTimeFormat('es-MX', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'America/Mexico_City',
})
function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return reviewDateFormat.format(d)
}

// Cantidad seleccionada
const quantity = ref(1)
const quantityError = ref('')

// ¿Se puede subir el contador + sin superar el stock disponible?
const canIncrementQty = computed(() =>
  remainingStock.value == null ? true : quantity.value < remainingStock.value
)

function clampQuantity() {
  const n = Math.floor(Number(quantity.value))
  let val = !Number.isFinite(n) || n < minOrderQuantity.value ? minOrderQuantity.value : n
  if (remainingStock.value != null && val > remainingStock.value) val = remainingStock.value
  quantity.value = val
}

function decrementQty() {
  quantity.value = Math.max(minOrderQuantity.value, quantity.value - 1)
}

function incrementQty() {
  if (!canIncrementQty.value) return
  quantity.value = quantity.value + 1
}

// Sincroniza la cantidad con el mínimo/formato cuando cambia el producto
watch(minOrderQuantity, (min) => {
  const opts = quantityOptions.value
  if (quantity.value < min || (opts.length && !opts.includes(quantity.value))) {
    quantity.value = opts.length ? opts[0] : min
  }
  quantityError.value = ''
})

// Agregar al carrito
function addToCart() {
  if (!product.value || !isPurchasable.value) return

  const qty = Number(quantity.value || 0)
  if (qty < minOrderQuantity.value) {
    quantityError.value = `El mínimo de compra es ${minOrderQuantity.value} piezas.`
    return
  }
  quantityError.value = ''

  const cartStore = useCartStore()

  const cartItem = {
    id: product.value.id,
    slug: product.value.slug,
    sku: product.value.sku || null,
    name: product.value.name,
    subtitle: product.value.subtitle,
    // Precio: el de la variante seleccionada si existe, si no el del producto
    price: selectedVariant.value?.price ?? product.value.price,
    // Imagen: la de la variante seleccionada si existe, si no la del producto
    image: selectedVariant.value?.imageUrl || product.value.image,
    variant: selectedVariant.value ? {
      id: selectedVariant.value.id,
      name: selectedVariant.value.name,
      sku: selectedVariant.value.sku,
    } : null,
    quantity: quantity.value,
    // 🚚 true = sobre pedido (sin stock disponible) → se prepara en taller
    backorder: currentStock.value <= 0,
    prepDaysMin: product.value.prepDaysMin ?? null,
    prepDaysMax: product.value.prepDaysMax ?? null,
    // 📦 Dimensiones y peso para cotizar envío con Envía.com
    weightKg: product.value.weightKg ?? null,
    lengthCm: product.value.lengthCm ?? null,
    widthCm: product.value.widthCm ?? null,
    heightCm: product.value.heightCm ?? null,
    minOrderQuantity: minOrderQuantity.value,
    stock: availableStock.value,
    personalization: personalizationConfig.value?.enabled
      ? {
          fields: { ...personalizationForm.fields },
          fileName: personalizationForm.fileName || null,
          fileData: personalizationForm.fileData || null,
        }
      : null,
  }

  cartStore.addItem(cartItem)
  quantity.value = minOrderQuantity.value
  resetPersonalization()

  // 🎉 Toast de confirmación con miniatura y acciones
  showAddToast.value = true
  toastProduct.value = cartItem
  clearTimeout(toastTimer.value)
  toastTimer.value = setTimeout(() => {
    showAddToast.value = false
  }, 3500)
}

// Aplica el producto cargado: selecciona la variante inicial según la URL
// (?aroma=...) o la primera con stock disponible.
function applyProduct(p) {
  if (p?.variants?.length > 0) {
    const requestedAroma = route.query.aroma
    let initial = p.variants[0]

    if (requestedAroma) {
      const requested = String(requestedAroma).toLowerCase()
      const match = p.variants.find(v => {
        const prog = v.fragrance
        // Coincidir por slug del perfil o por nombre del aroma/variante
        if (prog) {
          if (prog.slug && prog.slug.toLowerCase() === requested) return true
          if (prog.name && prog.name.toLowerCase() === requested) return true
        }
        if (v.name && v.name.toLowerCase() === requested) return true
        return false
      })
      if (match) initial = match
    } else {
      // Por defecto, aterrizar en una variante con stock disponible.
      // Si todas están agotadas, se conserva la primera (mostrará "Agotado").
      const inStock = p.variants.find(v => Number(v.stock) > 0)
      if (inStock) initial = inStock
    }

    selectedVariant.value = initial
    // Si el producto usa el modelo flexible, inicializar la selección de
    // dimensiones a partir de la variante inicial.
    if (initial?.optionType1) {
      initFlexibleSelection(initial)
    }
    // Si la variante inicial tiene foto propia, mostrarla como imagen
    // principal de la galería (Opción A). Si no, se muestra el producto.
    showingVariantImage.value = !!(initial?.imageUrl)
  }
}

// Reacciona a la carga (SSR + hidratación + navegación entre productos).
watch(productData, (p) => {
  if (p) {
    error.value = false
    applyProduct(p)
    loadRelatedProducts(p.categorySlug, p.id)
  } else if (!loading.value) {
    // Solo se marca error cuando la carga terminó y no hay producto.
    error.value = true
  }
}, { immediate: true })

// Cargar productos relacionados
async function loadRelatedProducts(categorySlug, currentId) {
  if (!categorySlug) return
  try {
    const data = await $fetch('/api/products', {
      query: { category: categorySlug, limit: 4 }
    })
    if (data?.products) {
      relatedProducts.value = data.products.filter(p => p.id !== currentId).slice(0, 4)
    }
  } catch (e) {
    console.warn('No se pudieron cargar relacionados:', e.message)
  }
}

// SEO dinámico
const seoTitle = computed(() => {
  if (!product.value) return 'Producto | PITAYA LAB'
  return `${product.value.name}${product.value.subtitle ? ' – ' + product.value.subtitle : ''} | PITAYA LAB`
})

const seoDescription = computed(() => {
  if (!product.value) return ''
  return product.value.description || `Compra ${product.value.name} de PITAYA LAB. Productos botánicos biodegradables.`
})

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogImage: activeImage,
  ogType: 'product',
  ogUrl: () => `https://www.pitayalab.com.mx/product/${route.params.slug}`,
})

// 🏷️ Meta tags Open Graph de precio/stock (objeto "product").
// No los usa TikTok Shop (su importador por URL es por lista blanca), pero sí
// ayudan a Pinterest y a cualquier scraper/importador que lea Open Graph.
const ogProductMeta = computed(() => {
  if (!product.value) return []
  const price = String(activePrice.value ?? 0)
  const availability = currentStock.value > 0
    ? 'instock'
    : (product.value.allowBackorder ? 'preorder' : 'outofstock')
  return [
    { property: 'og:price:amount', content: price },
    { property: 'og:price:currency', content: 'MXN' },
    { property: 'og:availability', content: availability },
    { property: 'product:price:amount', content: price },
    { property: 'product:price:currency', content: 'MXN' },
    { property: 'product:availability', content: availability },
    { property: 'product:brand', content: product.value.brand || 'PITAYA LAB' },
  ]
})

useHead(() => ({
  meta: ogProductMeta.value,
}))

// 🏷️ JSON-LD Product Schema para Google Rich Results
const productSchema = computed(() => {
  if (!product.value) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${product.value.name}${product.value.subtitle ? ' – ' + product.value.subtitle : ''}`,
    description: product.value.description || product.value.name,
    sku: (product.value.variants?.length > 0) ? undefined : (product.value.sku || undefined),
    gtin: (product.value.variants?.length > 0) ? undefined : (product.value.gtin || undefined),
    mpn: (product.value.variants?.length > 0) ? undefined : (product.value.sku || undefined),
    brand: {
      '@type': 'Brand',
      name: product.value.brand || 'PITAYA LAB',
    },
    image: product.value.image || undefined,
    offers: {
      '@type': 'Offer',
      url: `https://www.pitayalab.com.mx/product/${route.params.slug}`,
      priceCurrency: 'MXN',
      price: hasVariantPriceRange.value ? minVariantPrice.value : (product.value.price || 0),
      availability: product.value.stock > 0
        ? 'https://schema.org/InStock'
        : (product.value.allowBackorder ? 'https://schema.org/PreOrder' : 'https://schema.org/OutOfStock'),
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'MX',
        returnPolicyCategory: 'https://schema.org/MerchantReturnUnspecified',
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'MX',
        },
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: product.value.freeShipping ? '0' : '75',
          currency: 'MXN',
        },
      },
    },
    ...(product.value.variants?.length > 0 ? {
      additionalProperty: product.value.variants.map(v => ({
        '@type': 'PropertyValue',
        name: 'Aroma',
        value: v.name,
      })),
    } : {}),
  }
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      children: computed(() => JSON.stringify(productSchema.value, null, 2)),
    },
  ],
})

// ⭐ Reseñas de visitantes
const reviewForm = reactive({
  name: '',
  email: '',
  rating: 5,
  comment: '',
  website: '',
  submitted: false,
  sending: false,
  error: '',
})

// Token firmado de reseña verificada (llega desde el correo de confirmación).
const reviewToken = computed(() => {
  const t = route.query.token
  const raw = Array.isArray(t) ? t[0] : t
  return raw && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(String(raw)) ? String(raw) : null
})

async function submitReview() {
  if (!product.value || reviewForm.sending) return
  reviewForm.sending = true
  reviewForm.error = ''
  try {
    const res = await $fetch('/api/reviews', {
      method: 'POST',
      body: {
        name: reviewForm.name,
        email: reviewForm.email || null,
        product: product.value.name,
        product_id: product.value.id,
        rating: reviewForm.rating,
        comment: reviewForm.comment,
        website: reviewForm.website,
        token: reviewToken.value,
      },
    })
    if (res?.success) {
      reviewForm.submitted = true
    } else {
      throw new Error(res?.message || 'No se pudo enviar la reseña')
    }
  } catch (e) {
    reviewForm.error = e?.data?.message || e?.message || 'No se pudo enviar la reseña. Intenta de nuevo.'
  } finally {
    reviewForm.sending = false
  }
}

onMounted(() => {
  nowTick.value = new Date()
  deliveryTickTimer = setInterval(() => {
    nowTick.value = new Date()
  }, 30000)

  loadProductConfig()
  loadDeliveryConfigFromDB()
})

onUnmounted(() => {
  if (deliveryTickTimer) clearInterval(deliveryTickTimer)
  clearTimeout(toastTimer.value)
})
</script>

<style scoped>
/* Resumen de la descripción: 10rem de alto con un degradado que se desvanece
   hacia abajo. Se usa mask-image en vez de un color de fondo porque la página
   tiene su propio degradado y así el corte se ve igual sobre cualquier fondo. */
.desc-collapsed {
  max-height: 10rem;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to bottom, #000 60%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 60%, transparent 100%);
}
</style>
