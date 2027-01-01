<template>
  <div class="min-h-screen">
    <!-- Header (configurable: ocultable y compacto según blocks.header en site_config) -->
    <section
      v-if="catalogConfig.blocks.header.enabled"
      class="relative overflow-hidden bg-gradient-to-b from-primary-50 to-white"
      :class="catalogConfig.blocks.header.compact ? 'py-4' : 'py-6'"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="max-w-3xl mx-auto text-center">
          <span class="text-primary-600 font-semibold text-xs uppercase tracking-wider">{{ catalogConfig.header.badge }}</span>
          <h1 class="font-serif font-bold text-earth-900 mt-2 mb-1 text-2xl md:text-3xl">
            {{ catalogConfig.header.title }} <span class="text-transparent bg-clip-text bg-gradient-to-r from-primary-600 to-amber-500">{{ catalogConfig.header.highlight }}</span>
          </h1>
          <p v-if="!catalogConfig.blocks.header.compact" class="text-sm text-earth-600 leading-relaxed">
            {{ catalogConfig.header.description }}
          </p>
        </div>
      </div>
    </section>

    <!-- 🔍 Filtros del catálogo
         ─────────────────────────────────────────────────────────────────────────────
         NOTA DE MANTENIMIENTO (importante leer antes de editar):
         • ESTA BARRA/DRAWER NO es "contenido CMS". Es LÓGICA DE CÓDIGO ligada al
           DOM de esta página. No se debe refactorizar como "sección editable del editor".
         • Los valores de las facetas (formato / aroma / colección / inspiración)
           se DERIVAN automáticamente de las tablas de la BD vía las options/
           computeds de abajo (categories, familyOptions, hotelOptions, aromas).
           Por eso, al cambiar en el admin una categoría, colección o perfil
           aromático, estos filtros se actualizan solos: NO hay doble fuente de
           verdad y no hace falta duplicar nada aquí.
         • Lo editable desde admin en esta página ES: el flag `blocks.filters.enabled`
           (mostrar/ocultar) y las etiquetas de los bloques, vía site_config >
           catalog_page > blocks. Todo lo demás es presentación de código.
         • Si a futuro se quieren FACETAS nuevas configurables (precio, certification,
           etc.), ahí SÍ conviene extraer esto a un componente genérico `FacetFilters.vue`
           que reciba config; ese refactor requiere DONDE esté la necesidad real.
         ───────────────────────────────────────────────────────────────────────────── -->
    <!-- 🔍 Filtros + Grid del catálogo: sidebar sticky en escritorio (lg+), drawer en móvil -->
    <section id="catalog-grid" v-if="catalogConfig.blocks.grid.enabled" class="scroll-mt-24">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <!-- 🌿 Explora por aroma (franja horizontal superior, full width) -->
        <div v-if="catalogConfig.blocks.filters.enabled && popularAromas.length" class="pt-6 pb-5 border-b border-stone-200/70">
          <div class="flex items-center justify-between mb-3">
            <p class="text-xs font-bold uppercase tracking-wider text-earth-500">Explora por aroma</p>
            <NuxtLink
              to="/aromas"
              class="text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors whitespace-nowrap"
            >
              Ver todos ({{ popularAromas.length }}) →
            </NuxtLink>
          </div>
          <div class="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
            <button
              v-for="aroma in popularAromas.slice(0, 10)"
              :key="aroma.id"
              @click="toggleAroma(aroma)"
              class="flex flex-col items-center gap-1.5 shrink-0 w-[76px] group"
              :aria-label="`Filtrar por ${aroma.name}`"
            >
              <span
                class="w-14 h-14 rounded-full overflow-hidden border-2 bg-earth-100 transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg shrink-0"
                :class="activeFragrance === aroma.id ? 'border-emerald-600 ring-4 ring-emerald-100' : 'border-white group-hover:border-emerald-200'"
              >
                <img
                  v-if="aroma.image"
                  :src="useOptimizedImage(aroma.image, { width: 160, quality: 80 })"
                  :alt="aroma.name"
                  class="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <span
                  v-else
                  class="w-full h-full flex items-center justify-center text-lg font-serif font-semibold text-emerald-700 bg-gradient-to-br from-emerald-50 to-amber-50"
                >{{ aroma.name.charAt(0) }}</span>
              </span>
              <span
                class="text-[11px] font-medium text-earth-700 leading-tight text-center line-clamp-2 transition-colors"
                :class="activeFragrance === aroma.id ? 'text-emerald-700 font-semibold' : 'group-hover:text-emerald-700'"
              >
                {{ aroma.name }}
              </span>
            </button>
          </div>
        </div>

        <!-- Layout 2 columnas: sidebar sticky (lg+) + grid -->
        <div class="flex gap-8 pt-6 pb-12">
          <aside
            v-if="catalogConfig.blocks.filters.enabled"
            class="hidden lg:block w-64 shrink-0 sticky top-24 self-start space-y-6 border-r border-stone-200/70 pr-6"
            aria-label="Filtros del catálogo"
          >
            <!-- Solo disponibles -->
            <div>
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-earth-700">Solo disponibles</span>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="onlyAvailable"
                  @click="onlyAvailable = !onlyAvailable"
                  class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                  :class="onlyAvailable ? 'bg-emerald-600' : 'bg-earth-200'"
                >
                  <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform" :class="onlyAvailable ? 'translate-x-6' : 'translate-x-1'"></span>
                </button>
              </div>
              <p class="text-[11px] text-earth-400 mt-1">Oculta los productos agotados.</p>
            </div>

            <!-- Categoría -->
            <div v-if="categoryOptions.length > 1">
              <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Categoría</h3>
              <div class="space-y-1">
                <label
                  v-for="cat in categoryOptions"
                  :key="cat.id"
                  class="flex items-center gap-2.5 text-sm cursor-pointer group"
                >
                  <input
                    type="checkbox"
                    :checked="activeCategory === cat.id"
                    @change="activeCategory = cat.id"
                    class="h-4 w-4 rounded border-earth-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                  />
                  <span class="flex-1 truncate" :class="activeCategory === cat.id ? 'font-semibold text-earth-900' : 'text-earth-600 group-hover:text-earth-900'">{{ cat.label }}</span>
                  <span class="text-xs text-earth-400">{{ cat.count }}</span>
                </label>
              </div>
            </div>

            <!-- Precio -->
            <div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Precio</h3>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="r in PRICE_RANGES"
                  :key="r.key"
                  @click="priceRange = r.key"
                  class="px-3 py-1.5 rounded-full text-xs font-medium border transition-colors"
                  :class="priceRange === r.key ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-earth-600 border-earth-200 hover:border-primary-300'"
                >
                  {{ r.label }}
                </button>
              </div>
            </div>

            <!-- Colección olfativa / Familia -->
            <div v-if="familyOptionsVisible.length">
              <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Colección olfativa</h3>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="fam in familyOptionsVisible"
                  :key="fam.key"
                  @click="activeFamily = (activeFamily === fam.key ? 'all' : fam.key)"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors"
                  :class="activeFamily === fam.key ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-earth-600 border-earth-200 hover:border-primary-300'"
                >
                  <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: familyColor(fam.key) }"></span>
                  {{ fam.label }}
                  <span class="opacity-70">{{ fam.count }}</span>
                </button>
              </div>
            </div>

            <!-- Aroma -->
            <div v-if="aromas.length">
              <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Aroma</h3>
              <div class="space-y-0.5 max-h-72 overflow-y-auto pr-1">
                <button
                  v-for="aroma in visibleAromas"
                  :key="aroma.id"
                  @click="toggleAromaFilter(aroma)"
                  class="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors"
                  :class="[
                    activeFragrance === aroma.id ? 'bg-emerald-50' : 'hover:bg-earth-50',
                    (aromaProductCounts[aroma.id] || 0) === 0 ? 'opacity-40 pointer-events-none' : '',
                  ]"
                >
                  <span class="w-6 h-6 rounded-full overflow-hidden bg-earth-100 flex-shrink-0">
                    <img
                      v-if="aroma.image"
                      :src="useOptimizedImage(aroma.image, { width: 96, quality: 80 })"
                      :alt="aroma.name"
                      class="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    <span v-else class="w-full h-full flex items-center justify-center text-xs font-serif font-semibold text-primary-700">{{ aroma.name.charAt(0) }}</span>
                  </span>
                  <span class="text-sm flex-1 truncate" :class="activeFragrance === aroma.id ? 'font-semibold text-emerald-700' : 'text-earth-700'">{{ aroma.name }}</span>
                  <span class="text-[10px] text-earth-400 flex-shrink-0">{{ aromaProductCounts[aroma.id] || 0 }}</span>
                </button>
                <button
                  v-if="aromas.length > AROMAS_PREVIEW"
                  @click="showAllAromas = !showAllAromas"
                  class="mt-1 w-full text-center text-xs font-medium text-primary-600 hover:text-primary-700 py-1.5"
                >
                  {{ showAllAromas ? 'Ver menos' : `Ver todos (${aromas.length})` }}
                </button>
              </div>
            </div>

            <!-- Inspiración -->
            <div v-if="hotelOptions.length">
              <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Inspiración</h3>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="hot in hotelOptions.filter(h => h.count > 0)"
                  :key="hot.key"
                  @click="activeHotel = (activeHotel === hot.key ? 'all' : hot.key)"
                  class="px-3 py-1.5 rounded-full text-xs font-medium border transition-colors"
                  :class="activeHotel === hot.key ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-earth-600 border-earth-200 hover:border-amber-300'"
                >
                  {{ hot.label }} <span class="opacity-70">{{ hot.count }}</span>
                </button>
              </div>
            </div>
          </aside>

          <!-- Columna derecha: toolbar + grid -->
          <div class="flex-1 min-w-0">
            <!-- Toolbar: contador único, chips y orden -->
            <div v-if="catalogConfig.blocks.filters.enabled" class="flex items-center justify-between flex-wrap gap-3 mb-4">
              <!-- Izquierda: Filtrar (móvil) + chips removibles -->
              <div class="flex items-center gap-2 flex-wrap">
                <button
                  @click="filtersOpen = true"
                  class="lg:hidden inline-flex items-center gap-2 rounded-full bg-primary-600 text-white hover:bg-primary-700 text-sm font-semibold px-4 py-2 transition-all shadow-sm hover:shadow-md"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"/></svg>
                  Filtrar
                  <span v-if="activeFilterCount > 0" class="min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-white/25 text-white text-[10px] font-bold">{{ activeFilterCount }}</span>
                </button>

                <button
                  v-for="chip in activeFilterChips"
                  :key="chip.key"
                  @click="removeChip(chip)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-earth-50 border border-earth-200 text-earth-700 text-xs font-medium hover:border-primary-300 hover:text-primary-700 transition-colors"
                >
                  {{ chip.label }}
                  <svg class="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
                <button
                  v-if="activeFilterChips.length > 0"
                  @click="resetFilters"
                  class="text-xs font-medium text-earth-400 hover:text-primary-600 underline underline-offset-2 transition-colors"
                >Limpiar todo</button>
              </div>

              <!-- Derecha: contador único + orden -->
              <div class="flex items-center gap-4">
                <p class="text-sm text-earth-500">
                  <span v-if="!loading" class="font-semibold text-earth-800">{{ filteredProducts.length }}</span>
                  <span class="text-earth-400">{{ loading ? '…' : (filteredProducts.length === 1 ? ' producto' : ' productos') }}</span>
                </p>
                <label class="flex items-center gap-2 text-sm text-earth-600">
                  <span class="text-xs font-medium uppercase tracking-wider text-earth-400">Ordenar por:</span>
                  <select
                    v-model="sortBy"
                    class="bg-white border border-earth-200 rounded-lg px-2.5 py-1.5 text-sm text-earth-800 focus:outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
                  >
                    <option value="featured">Destacados</option>
                    <option value="priceAsc">Precio: menor a mayor</option>
                    <option value="priceDesc">Precio: mayor a menor</option>
                    <option value="discountDesc">Mayor descuento</option>
                  </select>
                </label>
              </div>
            </div>

            <!-- Cargando -->
            <div v-if="loading" class="text-center py-20">
              <div class="w-12 h-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
              <p class="text-earth-500">Cargando productos...</p>
            </div>

            <!-- Sin resultados -->
            <div v-if="!loading && filteredProducts.length === 0" class="text-center py-20">
              <p class="text-earth-600 text-lg mb-2">No encontramos productos con esos filtros.</p>
              <p class="text-earth-400 text-sm mb-6">Prueba con otra fragancia o categoría, o quita algún filtro.</p>
              <button
                @click="resetFilters"
                class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-full text-sm font-semibold transition-all"
              >
                Ver todos los productos
              </button>
            </div>

            <!-- Grid -->
            <div
              v-if="!loading && filteredProducts.length > 0"
              class="grid gap-4 sm:gap-6"
              :class="catalogConfig.blocks.filters.enabled ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4'"
            >
              <div v-for="product in filteredProducts" :key="product.id">
                <ProductCard
                  :product-name="product.name"
                  :subtitle="product.subtitle"
                  :short-description="''"
                  :image-url="productDisplayImage(product)"
                  :amazon-link="product.amazonLink"
                  :product-slug="product.slug"
                  :price="product.price"
                  :compare-at-price="product.compareAtPrice"
                  :price-from="product.priceFrom"
                  :has-price-range="product.hasPriceRange"
                  :product-id="product.id"
                  :sku="product.sku"
                  :variants="product.variants"
                  :is-kit="product.isKit"
                  :fragrances="product.fragrances"
                  :badge="product.badge"
                  :is-featured="product.isFeatured"
                  :is-seasonal="product.isSeasonal"
                  :prep-days-min="product.prepDaysMin"
                  :prep-days-max="product.prepDaysMax"
                  :min-order-quantity="product.minOrderQuantity"
                  :requires-personalization="!!product.personalization?.enabled"
                  :stock="product.stock"
                  :category-slug="product.categorySlug"
                  :avg-rating="product.avgRating"
                  :review-count="product.reviewCount"
                  :link-query="activeFragrance ? { aroma: selectedAroma?.slug || selectedAroma?.name } : null"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 🌸 Aromas: la guía olfativa vive en su propia página /aromas -->
    <section class="py-12 bg-gradient-to-b from-primary-50/50 to-white">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="max-w-3xl mx-auto text-center bg-white rounded-3xl border border-primary-100 p-8 shadow-sm">
          <span class="text-3xl">🌸</span>
          <h2 class="font-serif font-bold text-2xl text-earth-900 mt-3 mb-2">Explora todos nuestros aromas</h2>
          <p class="text-earth-600 mb-5">Descubre la familia olfativa, las notas y la experiencia de cada fragancia, y en qué productos está disponible.</p>
          <NuxtLink
            to="/aromas"
            class="inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-xl text-sm font-semibold transition-all hover:shadow-lg"
          >
            Ver guía de aromas →
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- 🎛️ DRAWER DE FILTROS (móvil) — overlay deslizante -->
    <Teleport to="body">
      <!-- Overlay -->
      <div
        class="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm transition-opacity duration-300"
        :class="filtersOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'"
        @click="filtersOpen = false"
      ></div>

      <!-- Drawer sidebar -->
      <aside
        aria-label="Filtros del catálogo"
        aria-hidden="filtersOpen"
        class="fixed top-0 right-0 z-[70] h-full w-full max-w-md bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-out"
        :class="filtersOpen ? 'translate-x-0' : 'translate-x-full'"
      >
        <!-- Encabezado -->
        <div class="flex items-center justify-between px-5 py-4 border-b border-earth-100 bg-earth-50/40">
          <div>
            <h2 class="font-serif font-bold text-lg text-earth-900">Filtrar productos</h2>
            <p class="text-xs text-earth-400 mt-0.5">Disponibilidad, categoría, precio, colección y aroma</p>
          </div>
          <button
            @click="filtersOpen = false"
            class="w-9 h-9 rounded-full bg-white border border-earth-100 hover:bg-earth-50 flex items-center justify-center text-earth-500 hover:text-earth-700 transition-colors shadow-sm"
            :aria-label="'Cerrar filtros'"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <!-- Contenido scrollable -->
        <div class="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          <!-- Solo disponibles -->
          <div>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-earth-700">Solo disponibles</span>
              <button
                type="button"
                role="switch"
                :aria-checked="onlyAvailable"
                @click="onlyAvailable = !onlyAvailable"
                class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                :class="onlyAvailable ? 'bg-emerald-600' : 'bg-earth-200'"
              >
                <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform" :class="onlyAvailable ? 'translate-x-6' : 'translate-x-1'"></span>
              </button>
            </div>
            <p class="text-[11px] text-earth-400 mt-1">Muestra solo productos con stock (los recuerdos cuentan por ser sobre pedido).</p>
          </div>

          <!-- Categoría -->
          <div v-if="categoryOptions.length > 1" class="border-t border-earth-100 pt-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Categoría</h3>
            <div class="space-y-1">
              <label v-for="cat in categoryOptions" :key="cat.id" class="flex items-center gap-2.5 text-sm cursor-pointer group">
                <input
                  type="checkbox"
                  :checked="activeCategory === cat.id"
                  @change="activeCategory = cat.id"
                  class="h-4 w-4 rounded border-earth-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                />
                <span class="flex-1 truncate" :class="activeCategory === cat.id ? 'font-semibold text-earth-900' : 'text-earth-600 group-hover:text-earth-900'">{{ cat.label }}</span>
                <span class="text-xs text-earth-400">{{ cat.count }}</span>
              </label>
            </div>
          </div>

          <!-- Precio -->
          <div class="border-t border-earth-100 pt-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Precio</h3>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="r in PRICE_RANGES"
                :key="r.key"
                @click="priceRange = r.key"
                class="px-3 py-1.5 rounded-full text-xs font-medium border transition-colors"
                :class="priceRange === r.key ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-earth-600 border-earth-200 hover:border-primary-300'"
              >
                {{ r.label }}
              </button>
            </div>
          </div>

          <!-- Colección olfativa / Familia -->
          <div v-if="familyOptionsVisible.length" class="border-t border-earth-100 pt-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Colección olfativa</h3>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="fam in familyOptionsVisible"
                :key="fam.key"
                @click="activeFamily = (activeFamily === fam.key ? 'all' : fam.key)"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors"
                :class="activeFamily === fam.key ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-earth-600 border-earth-200 hover:border-primary-300'"
              >
                <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: familyColor(fam.key) }"></span>
                {{ fam.label }}
                <span class="opacity-70">{{ fam.count }}</span>
              </button>
            </div>
          </div>

          <!-- Aroma -->
          <div v-if="aromas.length" class="border-t border-earth-100 pt-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Aroma</h3>
            <div class="relative mb-2">
              <div class="flex items-center gap-2 bg-earth-50 rounded-xl px-3 py-2 border border-earth-200 focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-100 transition-all">
                <svg class="w-4 h-4 text-earth-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                <input
                  v-model="searchQuery"
                  type="text"
                  placeholder="Busca un aroma..."
                  class="flex-1 bg-transparent outline-none text-earth-800 placeholder-earth-400 text-sm"
                  @input="showSuggestions = true"
                  @keydown.esc="showSuggestions = false"
                />
                <button v-if="searchQuery" @click="clearSearch" class="text-earth-400 hover:text-earth-600 transition-colors" :aria-label="'Limpiar búsqueda'">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
              <!-- Sugerencias -->
              <div v-if="showSuggestions && filteredAromas.length > 0" class="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border border-earth-100 z-10 overflow-hidden">
                <button
                  v-for="aroma in filteredAromas"
                  :key="aroma.id"
                  @click="pickAromaFromDrawer(aroma)"
                  class="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-primary-50/50 text-left transition-colors"
                >
                  <span class="w-6 h-6 rounded-full overflow-hidden bg-earth-100 flex-shrink-0">
                    <img
                      v-if="aroma.image"
                      :src="useOptimizedImage(aroma.image, { width: 96, quality: 80 })"
                      :alt="aroma.name"
                      class="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    <span v-else class="w-full h-full flex items-center justify-center text-xs font-serif font-semibold text-primary-700">{{ aroma.name.charAt(0) }}</span>
                  </span>
                  <span class="text-sm font-medium text-earth-800 flex-1 truncate">{{ aroma.name }}</span>
                  <span class="text-[10px] text-earth-400">{{ aroma.categoryLabel }}</span>
                </button>
              </div>
            </div>

            <div class="rounded-xl border border-earth-100 space-y-0.5 p-1 max-h-72 overflow-y-auto">
              <button
                v-for="aroma in visibleAromas"
                :key="aroma.id"
                @click="toggleAromaFilter(aroma)"
                class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors"
                :class="[
                  activeFragrance === aroma.id ? 'bg-emerald-50' : 'hover:bg-earth-50',
                  (aromaProductCounts[aroma.id] || 0) === 0 ? 'opacity-40 pointer-events-none' : '',
                ]"
              >
                <span class="w-6 h-6 rounded-full overflow-hidden bg-earth-100 flex-shrink-0">
                  <img
                    v-if="aroma.image"
                    :src="useOptimizedImage(aroma.image, { width: 96, quality: 80 })"
                    :alt="aroma.name"
                    class="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <span v-else class="w-full h-full flex items-center justify-center text-xs font-serif font-semibold text-primary-700">{{ aroma.name.charAt(0) }}</span>
                </span>
                <span class="text-sm flex-1 truncate" :class="activeFragrance === aroma.id ? 'font-semibold text-emerald-700' : 'text-earth-700'">{{ aroma.name }}</span>
                <span class="text-[10px] text-earth-400 flex-shrink-0">{{ aromaProductCounts[aroma.id] || 0 }}</span>
              </button>
            </div>

            <button
              v-if="aromas.length > AROMAS_PREVIEW"
              @click="showAllAromas = !showAllAromas"
              class="mt-2 w-full text-center text-xs font-medium text-primary-600 hover:text-primary-700 py-1.5"
            >
              {{ showAllAromas ? 'Ver menos' : `Ver todos (${aromas.length})` }}
            </button>
          </div>

          <!-- Inspiración -->
          <div v-if="hotelOptions.length" class="border-t border-earth-100 pt-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-earth-500 mb-2">Inspiración</h3>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="hot in hotelOptions.filter(h => h.count > 0)"
                :key="hot.key"
                @click="activeHotel = (activeHotel === hot.key ? 'all' : hot.key)"
                class="px-3 py-1.5 rounded-full text-xs font-medium border transition-colors"
                :class="activeHotel === hot.key ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-earth-600 border-earth-200 hover:border-amber-300'"
              >
                {{ hot.label }} <span class="opacity-70">{{ hot.count }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Footer: total resultados + acciones -->
        <div class="border-t border-earth-100 px-5 py-4 bg-white flex-shrink-0 flex items-center gap-2">
          <button
            @click="resetFilters"
            class="text-sm text-earth-500 hover:text-primary-600 font-medium underline underline-offset-2 flex-shrink-0 mr-auto"
          >
            Limpiar todo
          </button>
          <button
            @click="filtersOpen = false"
            class="inline-flex items-center justify-center rounded-full bg-earth-900 hover:bg-earth-800 text-white text-sm font-semibold px-5 py-3 transition-colors flex-1"
          >
            Ver {{ filteredProducts.length }} resultados
          </button>
        </div>
      </aside>
    </Teleport>
  </div>
</template>

<script setup>
usePageSeo('/catalog', {
  title: 'Catálogo de Productos | PITAYA LAB',
  description: 'Explora nuestro catálogo completo de velas de soya perfumadas, aceites aromáticos para difusores y brumas aromáticas. Productos botánicos biodegradables.',
  ogTitle: 'Catálogo PITAYA LAB | Velas, Aceites y Brumas',
  ogDescription: 'Descubre todos nuestros productos: velas de soya clásicas y místicas, aceites aromáticos y brumas. Hecho en México.',
})

// Configuración editable de la página de catálogo (desde site_config)
const catalogConfig = reactive({
  header: {
    badge: 'Catálogo',
    title: 'Nuestros',
    highlight: 'Productos',
    description: 'Descubre nuestra colección completa de velas de soya, aceites aromáticos y brumas. Cada producto elaborado con ingredientes botánicos para cuidar de ti y del planeta.',
  },
  // Control de visibilidad/estilo de cada bloque de la página (editable en admin)
  blocks: {
    header: { enabled: true, compact: false },
    filters: { enabled: true },
    // La galería de aromas vive embebida en el catálogo (el descubrimiento por
    // fragancia ya no ocupa una página aparte). Se puede apagar desde el panel
    // admin (site_config > catalog_page.blocks).
    olfactory: { enabled: true },
    grid: { enabled: true },
  },
})

// Cargar configuración editable desde site_config (SSR: la respuesta se comparte
// vía payload para que servidor y cliente hidraten exactamente lo mismo).
const { data: catalogConfigData } = await useAsyncData('catalog-config', async () => {
  const supabase = useNuxtApp().$supabase
  if (!supabase) return null
  const { data, error } = await supabase
    .from('site_config')
    .select('value')
    .eq('key', 'catalog_page')
    .single()
  if (error) return null
  return data?.value || null
})

function applyCatalogConfig(value) {
  if (!value) return
  Object.assign(catalogConfig.header, value.header)
  if (value.blocks) {
    // Merge de bloques con defaults (para tolerar configs existentes sin `blocks`)
    Object.assign(catalogConfig.blocks,
      typeof value.blocks === 'object' && value.blocks
        ? value.blocks
        : { header: { enabled: true, compact: false } }
    )
    // Normalizar cada bloque para que tengo enabled (default true)
    Object.keys(catalogConfig.blocks).forEach((k) => {
      const b = catalogConfig.blocks[k]
      catalogConfig.blocks[k] = typeof b === 'object' && b ? { enabled: true, ...b } : { enabled: true }
    })
  }
}
applyCatalogConfig(catalogConfigData.value)

// Categorías cargadas dinámicamente desde la base de datos (SSR).
const { data: categoriesData } = await useAsyncData('catalog-categories', async () => {
  const supabase = useNuxtApp().$supabase
  if (!supabase) return []
  const { data, error } = await supabase
    .from('product_categories')
    .select('id, name, slug')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (error) return []
  return data || []
})
const categories = computed(() => [
  { id: 'all', label: 'Todos' },
  ...(categoriesData.value || [])
    .filter(c => c.slug !== 'recuerdos')
    .map(c => ({ id: c.slug, label: c.name })),
])

const activeCategory = ref('all')
const activeFragrance = ref(null)
// 🎨 Facetas transversales (colección olfativa / inspiración de hotel)
const activeFamily = ref('all') // slug de colección
const activeHotel = ref('all')  // hotel_reference (normalizado)
const onlyAvailable = ref(false) // solo productos disponibles (stock > 0 o recuerdos)
const searchQuery = ref('')
const showSuggestions = ref(false)

// Filtro por rango de precio y ordenamiento del grid.
const priceRange = ref('all') // 'all' | 'under150' | '150to300' | 'over300'
const sortBy = ref('featured') // 'featured' | 'priceAsc' | 'priceDesc' | 'discountDesc'
const PRICE_RANGES = [
  { key: 'all', label: 'Todos' },
  { key: 'under150', label: 'Hasta $150' },
  { key: '150to300', label: '$150 – $300' },
  { key: 'over300', label: 'Más de $300' },
]

// Estado del panel de filtros (colapsable dentro de la barra, en cualquier viewport)
const filtersOpen = ref(false)

// Nº de filtros activos visibles en el badge del botón "Filtrar y explorar"
const activeFilterCount = computed(() => {
  let n = 0
  if (activeCategory.value !== 'all') n++
  if (activeFragrance.value) n++
  if (activeFamily.value !== 'all') n++
  if (activeHotel.value !== 'all') n++
  if (onlyAvailable.value) n++
  if (priceRange.value !== 'all') n++
  if (searchQuery.value.trim()) n++
  return n
})

// Cuántos aromas se muestran antes de "Ver más"
const AROMAS_PREVIEW = 8
const showAllAromas = ref(false)

// Productos desde API (SSR: useFetch comparte la respuesta vía payload).
const { data: productsData, pending: productsPending } = await useFetch('/api/products', {
  default: () => ({ products: [] }),
})
const products = computed(() => productsData.value?.products || [])

// `loading` refleja el pending real de la carga de productos (false en SSR,
// por lo que la grilla ya viene renderizada del servidor, sin parpadeo).
const loading = computed(() => productsPending.value)

// Perfiles aromáticos crudos (fragancias activas) desde la base de datos (SSR).
const { data: aromasData } = await useAsyncData('catalog-aromas', async () => {
  const supabase = useNuxtApp().$supabase
  if (!supabase) return []
  const { data, error } = await supabase
    .from('fragrance_profiles')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (error) return []
  return data || []
})
const aromasRaw = computed(() => (aromasData.value || []).map(mapAroma))

// Ids de fragancias presentes en al menos un producto activo del catálogo.
// Se usa para ocultar aromas que no tienen productos disponibles.
const availableAromaIds = computed(() => {
  const ids = new Set()
  for (const p of products.value) {
    for (const f of (p.fragrances || [])) {
      if (f.id) ids.add(f.id)
    }
  }
  return ids
})

// Aromas visibles: solo los que tienen al menos un producto disponible.
const aromas = computed(() => aromasRaw.value.filter(a => availableAromaIds.value.has(a.id)))

// Familias olfativas para el filtro de la galería de aromas embebida
const GALLERY_FAMILIES = {
  floral: { label: 'Floral', emoji: '🌸' },
  oriental: { label: 'Oriental', emoji: '✨' },
  amaderada: { label: 'Amaderada', emoji: '🪵' },
  citrica: { label: 'Cítrica', emoji: '🍋' },
}
const activeGalleryFamily = ref('todas')

const galleryFamilyOptions = computed(() => {
  const opts = [{ key: 'todas', label: 'Todas', emoji: '🌸', count: aromas.value.length }]
  Object.entries(GALLERY_FAMILIES).forEach(([key, v]) => {
    const count = aromas.value.filter(a => a.family === key).length
    if (count > 0) opts.push({ key, label: v.label, emoji: v.emoji, count })
  })
  return opts
})

const filteredGalleryAromas = computed(() => {
  if (activeGalleryFamily.value === 'todas') return aromas.value
  return aromas.value.filter(a => a.family === activeGalleryFamily.value)
})

// Todos los aromas (para el selector desplegable)
const allAromas = computed(() => aromas.value)

// Aromas filtrados por búsqueda (autocompletado)
const filteredAromas = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return aromas.value.slice(0, 6)
  return aromas.value
    .filter(a => a.name.toLowerCase().includes(q) || (a.categoryLabel || '').toLowerCase().includes(q))
    .slice(0, 6)
})

// Aroma seleccionado (para el panel de experiencia olfativa)
const selectedAroma = computed(() => {
  if (!activeFragrance.value) return null
  return aromas.value.find(a => a.id === activeFragrance.value) || null
})

const activeFragranceName = computed(() => {
  return selectedAroma.value?.name || ''
})

// Imagen a mostrar para un producto en la grilla:
//  - Si hay un aroma activo y ese producto tiene una imagen propia de la
//    variante para ese aroma (elegida en el admin desde la galería), se usa esa.
//  - Si no, se usa la imagen principal del producto.
function productDisplayImage(product) {
  if (!product) return ''
  if (activeFragrance.value && product.variantImageByFragrance?.[activeFragrance.value]) {
    return product.variantImageByFragrance[activeFragrance.value]
  }
  return product.image || ''
}

// Nombre/etiqueta de la categoría (formato) activa elegida
const activeCategoryName = computed(() => {
  if (activeCategory.value === 'all') return ''
  const c = categories.value.find(x => x.id === activeCategory.value)
  return c?.label || ''
})

const activeFamilyLabel = computed(() => {
  if (activeFamily.value === 'all') return ''
  const o = familyOptions.value.find(x => x.key === activeFamily.value)
  return o?.label || ''
})
const activeHotelLabel = computed(() => {
  if (activeHotel.value === 'all') return ''
  const o = hotelOptions.value.find(x => x.key === activeHotel.value)
  return o?.label || ''
})

const priceRangeLabel = computed(() => {
  const r = PRICE_RANGES.find(x => x.key === priceRange.value)
  return r?.label || ''
})

// Chips removibles de filtros activos (toolbar del grid).
const activeFilterChips = computed(() => {
  const chips = []
  if (activeCategory.value !== 'all') chips.push({ key: 'cat', label: activeCategoryName.value || 'Categoría' })
  if (activeFragrance.value) chips.push({ key: 'frag', label: activeFragranceName.value || 'Aroma' })
  if (activeFamily.value !== 'all') chips.push({ key: 'fam', label: activeFamilyLabel.value || 'Familia' })
  if (activeHotel.value !== 'all') chips.push({ key: 'hot', label: activeHotelLabel.value || 'Inspiración' })
  if (priceRange.value !== 'all') chips.push({ key: 'price', label: priceRangeLabel.value })
  if (onlyAvailable.value) chips.push({ key: 'avail', label: 'Solo disponibles' })
  return chips
})

function removeChip(chip) {
  if (chip.key === 'cat') activeCategory.value = 'all'
  if (chip.key === 'frag') clearAromaSelection()
  if (chip.key === 'fam') activeFamily.value = 'all'
  if (chip.key === 'hot') activeHotel.value = 'all'
  if (chip.key === 'price') priceRange.value = 'all'
  if (chip.key === 'avail') onlyAvailable.value = false
}

// Elegir un aroma desde el drawer: combina con colección/inspiración ya activas.
function pickAromaFromDrawer(aroma) {
  activeFragrance.value = aroma.id
  searchQuery.value = aroma.name
  onSearchInput()
}

// Map: para cada aroma, en qué tipos de producto (categorías) está disponible.
// Se calcula a partir de los productos cargados (cada uno trae sus fragancias
// y su categorySlug). Respeta el modelo N:N (un aroma existe en varios formatos).
const aromaTypesByFragrance = computed(() => {
  const map = {}
  products.value.forEach(p => {
    if (!p.categorySlug) return
    ;(p.fragrances || []).forEach(f => {
      if (!map[f.id]) map[f.id] = new Set()
      map[f.id].add(p.categoryLabel || p.category || p.categorySlug)
    })
  })
  // Convertir Set -> array ordenado
  const result = {}
  Object.keys(map).forEach(id => {
    result[id] = Array.from(map[id]).sort()
  })
  return result
})

// Tipos disponibles del aroma seleccionado (para mostrarlo en el panel)
const selectedAromaTypes = computed(() => {
  if (!selectedAroma.value) return []
  return aromaTypesByFragrance.value[selectedAroma.value.id] || []
})

// Helper para obtener aroma por id
function getScentById(id) {
  return aromas.value.find(s => s.id === id)
}

// Mapear un perfil aromático crudo a la forma esperada por la plantilla.
function mapAroma(p) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug || '',
    emoji: p.emoji || '🌸',
    family: p.olfactive_family || '',
    description: p.experience || p.subtitle || p.description || '',
    image: p.image_url,
    subtitle: p.subtitle || '',
    experience: p.experience || '',
    notes: p.notes || '',
    hotel_reference: p.inspiracion || '',
    // Sin tabla de colecciones: la "categoría" es la fragancia en sí (catálogo maestro)
    category: p.slug || '',
    categoryLabel: p.name || 'Perfil',
    vibe: p.experience || p.subtitle || '',
    bestFor: p.notes || p.description || p.inspiracion || '',
    notesList: parseNotes(p.notes),
  }
}

// Parsear notas aromáticas (SAL/COR/FONDO o formato simple)
function parseNotes(notes) {
  if (!notes) return []
  const raw = notes.split('/').map(n => n.trim()).filter(Boolean)
  const order = ['SAL', 'COR', 'FONDO']
  const ordered = order
    .map(label => {
      const found = raw.find(r => r.toUpperCase().startsWith(label))
      if (!found) return null
      return { label, values: found.replace(new RegExp(`^${label}\\.?\\s*`, 'i'), '') }
    })
    .filter(Boolean)

  // Si hay notas en formato SAL/COR/FONDO, usarlas
  if (ordered.length > 0) return ordered

  // Fallback: si las notas están en formato simple, agruparlas en una sola entrada
  if (raw.length > 0) {
    return [{ label: 'Notas', values: raw.join(', ') }]
  }

  return []
}

// Precio final efectivo (mínimo entre variantes si hay rango "Desde").
function finalPrice(p) {
  if (p.hasPriceRange && p.priceFrom != null) return Number(p.priceFrom)
  return Number(p.price) || 0
}

// % de descuento derivado del compare-at (para ordenar por "Mayor descuento").
function discountPct(p) {
  const comp = Number(p.compareAtPrice)
  const base = finalPrice(p)
  if (!comp || !base || comp <= base) return 0
  return Math.round((1 - base / comp) * 100)
}

function matchesPriceRange(p) {
  if (priceRange.value === 'all') return true
  const price = finalPrice(p)
  if (priceRange.value === 'under150') return price <= 150
  if (priceRange.value === '150to300') return price >= 150 && price <= 300
  if (priceRange.value === 'over300') return price > 300
  return true
}

// Aplica los filtros activos a una lista de productos. `exclude` permite omitir
// una faceta para calcular conteos cruzados honestos por opción.
function applyActiveFilters(list, exclude = {}) {
  let result = list

  if (!exclude.category && activeCategory.value !== 'all') {
    result = result.filter(p => p.categorySlug === activeCategory.value)
  }

  if (!exclude.fragrance && activeFragrance.value) {
    result = result.filter(p => (p.fragrances || []).some(f => f.id === activeFragrance.value))
  }

  if (!exclude.family && activeFamily.value !== 'all') {
    result = result.filter(p => productAttrKeys(p).cats.includes(activeFamily.value))
  }

  if (!exclude.hotel && activeHotel.value !== 'all') {
    result = result.filter(p => productAttrKeys(p).hotels.includes(activeHotel.value.toLowerCase()))
  }

  if (!exclude.availability && onlyAvailable.value) {
    result = result.filter(p => (p.stock || 0) > 0 || p.categorySlug === 'recuerdos')
  }

  if (!exclude.price) {
    result = result.filter(matchesPriceRange)
  }

  return result
}

// Disponible (stock > 0 o recuerdo bajo pedido) = 1, agotado = 0.
function availability(p) {
  return Number(p.stock) > 0 || p.categorySlug === 'recuerdos' ? 1 : 0
}

// Productos filtrados (por categoría, fragancia, colección e inspiración).
// Orden: disponibles primero, agotados al final (sort estable: conserva el
// sort_order dentro de cada grupo).
const filteredProducts = computed(() => {
  const list = applyActiveFilters(products.value).slice()
  const s = sortBy.value
  list.sort((a, b) => {
    // Agotados siempre al final (comportamiento previo del catálogo).
    const av = availability(b) - availability(a)
    if (av !== 0) return av
    if (s === 'priceAsc') return finalPrice(a) - finalPrice(b)
    if (s === 'priceDesc') return finalPrice(b) - finalPrice(a)
    if (s === 'discountDesc') return discountPct(b) - discountPct(a)
    // Destacados: featured primero, luego se conserva el sort_order original.
    return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0)
  })
  return list
})

// Número de productos por categoría, respetando el resto de filtros activos
// (conteos cruzados: cada formato muestra cuántos productos hay con el aroma/faceta elegida).
const categoryCounts = computed(() => {
  const base = applyActiveFilters(products.value, { category: true })
  const counts = { all: base.length }
  base.forEach(p => {
    if (p.categorySlug) {
      counts[p.categorySlug] = (counts[p.categorySlug] || 0) + 1
    }
  })
  return counts
})

// Categorías visibles en el sidebar: solo las que tienen al menos 1 producto.
const categoryOptions = computed(() =>
  categories.value
    .filter(c => c.id === 'all' || (categoryCounts.value[c.id] || 0) > 0)
    .map(c => ({ ...c, count: categoryCounts.value[c.id] || 0 }))
)

// Conteo de productos por aroma (para "populares" y para atenuar aromas sin resultados)
const aromaProductCounts = computed(() => {
  const base = applyActiveFilters(products.value, { fragrance: true })
  const c = {}
  base.forEach(p => {
    ;(p.fragrances || []).forEach(f => { if (f.id) c[f.id] = (c[f.id] || 0) + 1 })
  })
  return c
})

const popularAromas = computed(() =>
  [...aromas.value].sort((a, b) => (aromaProductCounts.value[b.id] || 0) - (aromaProductCounts.value[a.id] || 0))
)

const visibleAromas = computed(() =>
  showAllAromas.value ? popularAromas.value : popularAromas.value.slice(0, AROMAS_PREVIEW)
)

// ===== 🎨 Facetas: Familia olfativa (colección) e Inspiración (hotel) =====
// Mapa aroma.id -> { category(categoryLabel + slug), hotel_reference }
const aromaMetaById = computed(() => {
  const m = {}
  aromas.value.forEach(a => {
    m[a.id] = { family: a.family, category: a.categoryLabel, categoryKey: a.category, hotel: a.hotel_reference }
  })
  return m
})

// Atributos de faceta de un producto (para sus fragancias vinculadas)
function productAttrKeys(p) {
  const cats = new Set()
  const hotels = new Set()
  ;(p.fragrances || []).forEach(f => {
    const meta = aromaMetaById.value[f.id] || {}
    if (meta.family) cats.add(meta.family)
    if (meta.hotel) hotels.add(String(meta.hotel).toLowerCase())
  })
  return { cats: Array.from(cats), hotels: Array.from(hotels) }
}

// Opciones faceta "Colección": familias olfativas (floral, oriental, amaderada, cítrica)
const familyOptions = computed(() => {
  const order = ['floral', 'oriental', 'amaderada', 'citrica']
  const seen = {}
  aromas.value
    .filter(a => a.family)
    .forEach(a => {
      if (!seen[a.family]) {
        seen[a.family] = {
          key: a.family,
          label: GALLERY_FAMILIES[a.family]?.label || a.family,
          icon: GALLERY_FAMILIES[a.family]?.emoji || '⊛',
        }
      }
    })
  const list = order.map(k => seen[k]).filter(Boolean)
  // Familias que no estén en el orden canónico (datos nuevos) al final
  Object.values(seen).forEach(o => {
    if (!list.includes(o)) list.push(o)
  })
  const base = applyActiveFilters(products.value, { family: true })
  return list.map(o => ({
    ...o,
    count: base.filter(p => productAttrKeys(p).cats.includes(o.key)).length,
  }))
})

// Familias olfativas visibles: solo las que tienen al menos 1 producto.
const familyOptionsVisible = computed(() => familyOptions.value.filter(f => f.count > 0))

// Opciones faceta "Inspiración/hotel": aromas con hotel_reference
const hotelOptions = computed(() => {
  const seen = {}
  aromas.value.forEach(a => {
    if (a.hotel_reference) {
      const key = String(a.hotel_reference).trim()
      if (key && !seen[key]) seen[key] = { key, label: key }
    }
  })
  const list = Object.values(seen).sort((a, b) => (a.label || '').localeCompare(b.label || ''))
  const base = applyActiveFilters(products.value, { hotel: true })
  return list.map(o => ({
    ...o,
    count: base.filter(p => productAttrKeys(p).hotels.includes(o.key.toLowerCase())).length,
  }))
})

// Color de acento por familia olfativa
const FAMILY_COLORS = { floral: '#ec4899', oriental: '#f59e0b', amaderada: '#8b5cf6', citrica: '#10b981' }
function familyColor(key) {
  return FAMILY_COLORS[key] || '#6366f1'
}

function resetFilters() {
  activeCategory.value = 'all'
  activeFragrance.value = null
  activeFamily.value = 'all'
  activeHotel.value = 'all'
  onlyAvailable.value = false
  priceRange.value = 'all'
  searchQuery.value = ''
  showSuggestions.value = false
}

function clearSearch() {
  searchQuery.value = ''
  showSuggestions.value = false
}

function clearAromaSelection() {
  activeFragrance.value = null
  searchQuery.value = ''
  showSuggestions.value = false
}

function onSearchInput() {
  showSuggestions.value = true
}

function selectAroma(aroma) {
  activeFragrance.value = aroma.id
  activeFamily.value = 'all'
  activeHotel.value = 'all'
  searchQuery.value = aroma.name
  showSuggestions.value = false
}

// Selecciona un aroma desde la franja superior y lleva al cliente a los resultados
function selectAromaAndScroll(aroma) {
  selectAroma(aroma)
  nextTick(() => {
    document.getElementById('catalog-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

// Toggle del aroma desde la franja "Explora por aroma": un clic activa,
// un segundo clic sobre el activo lo deselecciona.
function toggleAroma(aroma) {
  if (activeFragrance.value === aroma.id) {
    clearAromaSelection()
  } else {
    selectAromaAndScroll(aroma)
  }
}

// Toggle del aroma desde el sidebar/drawer (sin scroll): selecciona o quita.
function toggleAromaFilter(aroma) {
  if (activeFragrance.value === aroma.id) {
    clearAromaSelection()
  } else {
    selectAroma(aroma)
  }
}

// "Ver todos" de la franja superior: lleva a la guía dedicada de aromas.
function exploreAllAromas() {
  return navigateTo('/aromas')
}

// Aplica un filtro por aroma desde la URL (?aroma=slug) al llegar al catálogo.
// Se ejecuta después de cargar los perfiles aromáticos.
function applyAromaFromUrl() {
  try {
    const route = useRoute()

    const slug = route.query.aroma
    if (slug && aromas.value.length > 0) {
      const aroma = aromas.value.find(a => a.slug && a.slug.toLowerCase() === String(slug).toLowerCase())
      if (aroma) selectAroma(aroma)
    }

    // Facetas transversales (solo si el aroma no vino por URL, porque selectAroma las resetea)
    if (!activeFragrance.value) {
      const fam = route.query.coleccion
      if (fam) {
        const exists = familyOptions.value.some(o => o.key === String(fam))
        if (exists) activeFamily.value = String(fam)
      }
    }
    if (!activeFragrance.value) {
      const hot = route.query.inspiracion
      if (hot) {
        const key = String(hot).toLowerCase()
        const match = hotelOptions.value.find(o => o.key.toLowerCase() === key)
        if (match) activeHotel.value = match.key
      }
    }
  } catch (e) {
    console.warn('No se pudo aplicar el aroma desde la URL', e)
  }
}


function selectFirstSuggestion() {
  if (filteredAromas.value.length > 0) {
    selectAroma(filteredAromas.value[0])
  }
}

function onSelectChange() {
  // Al cambiar el select, sincronizar la búsqueda
  if (activeFragrance.value) {
    const aroma = aromas.value.find(a => a.id === activeFragrance.value)
    searchQuery.value = aroma?.name || ''
    if (aroma) {
      activeFamily.value = 'all'
      activeHotel.value = 'all'
    }
  } else {
    searchQuery.value = ''
  }
  showSuggestions.value = false
}

// ---- UX del drawer: cerrar con Escape + bloquear scroll del body ----
if (import.meta.client) {
  onMounted(() => {
    window.addEventListener('keydown', onDrawerKeydown)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', onDrawerKeydown)
    document.body.style.overflow = ''
  })
}

function onDrawerKeydown(e) {
  if (e.key === 'Escape' && filtersOpen.value) {
    filtersOpen.value = false
  }
}

watch(() => filtersOpen.value, (open) => {
  if (import.meta.client) {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
  }
})

function formatPrice(price) {
  return Number(price).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Mapa de ícono por tipo de producto (para el filtro de categoría)
function categoryIcon(label) {
  const map = {
    'velas': '🕯️',
    'aceites': '💧',
    'brumas': '🌫️',
    'jabón': '🧼',
    'jabones': '🧼',
    'vela': '🕯️',
    'aceite': '💧',
    'bruma': '🌫️',
  }
  const key = String(label || '').toLowerCase()
  return map[key] || '🛍️'
}

// Aplicar categoría desde la URL (?categoria=slug) para enlaces directos del menú
// (ej. /catalog?categoria=recuerdos). Se valida contra las categorías cargadas.
function applyCategoryFromUrl() {
  try {
    const route = useRoute()
    const slug = route.query.formato || route.query.categoria
    if (!slug || categories.value.length === 0) return
    const target = String(slug).toLowerCase()
    const exists = categories.value.some(c => c.id && String(c.id).toLowerCase() === target)
    if (exists) activeCategory.value = target
  } catch (e) {
    console.warn('No se pudo aplicar la categoría desde la URL', e)
  }
}

// Sincronizar los filtros activos a la URL (compartible y sobrevive refresh/atrás)
const router = useRouter()
let urlSyncEnabled = false

function syncFiltersToUrl() {
  if (!import.meta.client || !urlSyncEnabled) return
  const q = {}
  if (activeCategory.value !== 'all') q.formato = activeCategory.value
  if (activeFragrance.value) {
    const a = aromas.value.find(x => x.id === activeFragrance.value)
    if (a) q.aroma = a.slug || a.name
  }
  if (activeFamily.value !== 'all') q.coleccion = activeFamily.value
  if (activeHotel.value !== 'all') q.inspiracion = activeHotel.value
  router.replace({ query: q })
}

watch([activeCategory, activeFragrance, activeFamily, activeHotel], () => {
  syncFiltersToUrl()
})

// Aplicar filtros desde la URL (?categoria=, ?aroma=, ?coleccion=, ?inspiracion=)
// tanto en servidor como en cliente: el SSR ya renderiza el catálogo filtrado.
applyCategoryFromUrl()
applyAromaFromUrl()

onMounted(() => {
  nextTick(() => { urlSyncEnabled = true })
})
</script>
