import { createClient } from '@supabase/supabase-js'

// ⭐ Lealtad — guarda la configuración en site_config (clave loyalty_config).
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const mxnPerPoint = Number(body.mxn_per_point)
    const { error } = await supabaseAdmin
      .from('site_config')
      .upsert({
        key: 'loyalty_config',
        value: {
          enabled: body.enabled !== false,
          mxn_per_point: mxnPerPoint > 0 ? mxnPerPoint : 10,
          min_redeem_points: Number(body.min_redeem_points) || 0,
        },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'key' })

    if (error) throw error

    return { success: true }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
