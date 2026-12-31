import { createClient } from '@supabase/supabase-js'

// ⭐ Lealtad — crea una recompensa canjeable por puntos.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { data, error } = await supabaseAdmin
      .from('loyalty_rewards')
      .insert({
        name: String(body.name || '').trim(),
        description: String(body.description || '').trim() || null,
        points_cost: Number(body.points_cost),
        discount_type: body.discount_type,
        discount_value: Number(body.discount_value) || 0,
        minimum_order_amount: Number(body.minimum_order_amount) || 0,
        validity_days: Number(body.validity_days) || 60,
        is_active: body.is_active !== false,
      })
      .select()
      .single()

    if (error) throw error

    return { success: true, reward: data }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
