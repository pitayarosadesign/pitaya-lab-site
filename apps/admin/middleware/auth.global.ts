export default defineNuxtRouteMiddleware(async (to, from) => {
  // 🔓 BYPASS solo en desarrollo local (sin login). En producción
  // (NODE_ENV = 'production') este bloque no aplica y el guard de sesión se
  // mantiene activo. El panel en producción queda además detrás de Vercel
  // Authentication (All Deployments).
  if (process.env.NODE_ENV === 'development') {
    return
  }

  // Solo proteger rutas que no sean login
  if (to.path === '/login') {
    return
  }

  // Solo ejecutar en el cliente (SSR no tiene session)
  if (process.server) {
    return
  }

  const nuxtApp = useNuxtApp()
  
  try {
    const { data: { session } } = await nuxtApp.$supabase.auth.getSession()
    
    if (!session) {
      return navigateTo('/login')
    }
  } catch (e) {
    return navigateTo('/login')
  }
})
