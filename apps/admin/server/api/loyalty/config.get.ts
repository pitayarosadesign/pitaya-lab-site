import { createClient } from '@supabase/supabase-js'

// ⭐ Lealtad — configuración vigente (site_config.loyalty_config).
export default defineEventHandler(async () => {
  const config = useRuntimeConfig()

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { data, error } = await supabaseAdmin
      .from('site_config')
      .select('value')
      .eq('key', 'loyalty_config')
      .maybeSingle()

    if (error) throw error

    const v = data?.value || {}
    return {
      enabled: v.enabled !== false,
      mxn_per_point: Number(v.mxn_per_point) > 0 ? Number(v.mxn_per_point) : 10,
      min_redeem_points: Number(v.min_redeem_points) || 0,
    }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
