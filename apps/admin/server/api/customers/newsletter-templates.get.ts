import { createClient } from '@supabase/supabase-js'

// 📬 Plantillas guardadas de newsletter (clave `newsletter_templates` en site_config).
// Se editan desde el modal de "Enviar newsletter" en Clientes.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabaseAdmin
    .from('site_config')
    .select('value')
    .eq('key', 'newsletter_templates')
    .maybeSingle()

  if (error) {
    throw createError({ statusCode: 500, message: error.message })
  }

  const templates = Array.isArray(data?.value) ? data.value : []
  return { templates }
})
