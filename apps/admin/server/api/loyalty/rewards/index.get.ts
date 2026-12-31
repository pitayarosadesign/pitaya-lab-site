import { createClient } from '@supabase/supabase-js'

// ⭐ Lealtad — lista las recompensas canjeables por puntos.
export default defineEventHandler(async () => {
  const config = useRuntimeConfig()

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { data, error } = await supabaseAdmin
      .from('loyalty_rewards')
      .select('*')
      .order('points_cost', { ascending: true })

    if (error) throw error

    return { rewards: data || [] }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
