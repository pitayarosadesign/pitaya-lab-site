<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<script setup>
// 🌿 Configuración global del sitio (logo, navbar, footer). Se precarga en SSR
// para que el logo SVG y su color del admin se rendericen en el primer paint
// (evita el "flash" del logo raster borroso). En cliente el NavBar ya dispara
// fetchConfig y el guard `loaded` evita duplicar la consulta.
const siteConfig = useSiteConfigStore()
if (import.meta.server) await siteConfig.fetchConfig()

useHead({
  htmlAttrs: {
    lang: 'es-MX'
  }
})

// 🌐 SEO global por defecto (site_config.seo_global). Cada página puede
// sobrescribirlo con usePageSeo / useSeoMeta. Los campos vacíos no se tocan,
// así que los valores base de nuxt.config siguen como último respaldo.
const { data } = useFetch('/api/site/seo', {
  default: () => ({ value: null, global: null }),
})
const g = computed(() => data.value?.global || {})

useHead({
  title: () => g.value.title || undefined,
  meta: () => {
    const metas = []
    if (g.value.description) metas.push({ name: 'description', content: g.value.description })
    if (g.value.keywords) metas.push({ name: 'keywords', content: g.value.keywords })
    return metas
  },
})

useSeoMeta({
  ogTitle: () => g.value.ogTitle || g.value.title || undefined,
  ogDescription: () => g.value.ogDescription || g.value.description || undefined,
  robots: () => g.value.robots || undefined,
})

// 📊 El píxel de Meta/Facebook se inyecta en el <head> desde nuxt.config.ts
// (app.head.script + noscript), para que esté presente en todas las páginas.
</script>
