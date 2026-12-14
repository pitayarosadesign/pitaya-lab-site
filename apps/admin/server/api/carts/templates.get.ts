import { createClient } from '@supabase/supabase-js'
import { getAbandonedCartTemplates } from '../../utils/abandonedCartTemplates'

// 📧 Plantillas de correo de carrito abandonado.
// Se guardan en `site_config` (clave `abandoned_cart_emails`) y se editan desde
// el panel. Si aún no se han personalizado, devolvemos las de defecto.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const templates = await getAbandonedCartTemplates(supabaseAdmin)
    return { templates }
  } catch (e: any) {
    console.error('Error en API carts/templates:', e)
    throw createError({ statusCode: 500, message: e?.message || 'Error leyendo plantillas' })
  }
})
