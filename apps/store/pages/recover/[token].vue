<template>
  <div class="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-50 to-white px-4">
    <div class="max-w-md w-full text-center">
      <!-- Cargando -->
      <template v-if="loading">
        <div class="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
        <h1 class="text-xl font-serif font-bold text-earth-900 mb-2">Recuperando tu carrito…</h1>
        <p class="text-sm text-earth-500">Un momento, estamos preparando tus productos.</p>
      </template>

      <!-- Error -->
      <template v-else-if="error">
        <p class="text-5xl mb-4">🛒</p>
        <h1 class="text-xl font-serif font-bold text-earth-900 mb-2">No pudimos recuperar tu carrito</h1>
        <p class="text-sm text-earth-500 mb-6">{{ error }}</p>
        <NuxtLink
          to="/catalog"
          class="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-full text-sm font-semibold transition-all"
        >
          ← Ver catálogo
        </NuxtLink>
      </template>
    </div>
  </div>
</template>

<script setup>
const route = useRoute()
const cart = useCartStore()
const loading = ref(true)
const error = ref('')

useSeoMeta({
  title: 'Recuperando tu carrito | PITAYA LAB',
  robots: 'noindex, nofollow',
})

onMounted(async () => {
  try {
    const token = Array.isArray(route.params.token) ? route.params.token[0] : route.params.token
    const res = await $fetch(`/api/cart/recover?token=${encodeURIComponent(token)}`)

    if (res?.items?.length) {
      cart.restore(res.items)
      const coupon = Array.isArray(route.query.coupon) ? route.query.coupon[0] : route.query.coupon
      const target = coupon
        ? `/checkout?coupon=${encodeURIComponent(String(coupon))}`
        : '/checkout'
      await navigateTo(target, { replace: true })
      return
    }

    error.value = 'Este enlace no contiene productos válidos.'
  } catch (e) {
    error.value = 'Este enlace de recuperación no es válido o ya expiró.'
  } finally {
    loading.value = false
  }
})
</script>
