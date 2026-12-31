<template>
  <div class="min-h-screen flex flex-col">
    <!-- Barra de navegación -->
    <NavBar />

    <!-- Contenido principal
         El padding superior compensa el header fijo. La navbar mide
         4rem (64px) en móvil y 5rem (80px) en desktop. -->
    <main class="flex-grow" style="padding-top: var(--nav-height, 4rem)">
      <slot />
    </main>

    <!-- Footer -->
    <FooterSection v-if="!isCheckout" />

    <!-- Footer minimalista del checkout: una sola línea, sin enlaces de salida -->
    <footer v-else class="border-t border-earth-100 bg-earth-50/60">
      <div class="max-w-6xl mx-auto px-4 py-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-5 text-center text-[11px] text-earth-400">
        <p>
          © 2026 Pitaya Lab · Pago seguro ·
          <NuxtLink to="/privacy" class="underline hover:text-primary-600 transition-colors">Privacidad</NuxtLink>
          ·
          <NuxtLink to="/terms" class="underline hover:text-primary-600 transition-colors">Términos</NuxtLink>
        </p>
      </div>
    </footer>

    <!-- Pop-up de bienvenida (10% primer pedido) -->
    <PromoPopup />
  </div>
</template>

<script setup>
import NavBar from '~/components/NavBar.vue'
import FooterSection from '~/components/FooterSection.vue'

// 🛒 En /checkout (y sus subrutas: success, cancel) el footer completo se
// reemplaza por una línea minimalista para no ofrecer salidas durante el pago.
const route = useRoute()
const isCheckout = computed(() => route.path === '/checkout' || route.path.startsWith('/checkout/'))

useHead({
  meta: [
    // p:domain_verify manejado en plugins/pinterest-verify.ts
  ]
})
</script>
