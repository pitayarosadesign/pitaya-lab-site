import { createClient } from '@supabase/supabase-js'

// ⭐ Lealtad — actualiza una recompensa existente.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { error } = await supabaseAdmin
      .from('loyalty_rewards')
      .update({
        name: String(body.name || '').trim(),
        description: String(body.description || '').trim() || null,
        points_cost: Number(body.points_cost),
        discount_type: body.discount_type,
        discount_value: Number(body.discount_value) || 0,
        minimum_order_amount: Number(body.minimum_order_amount) || 0,
        validity_days: Number(body.validity_days) || 60,
        is_active: body.is_active !== false,
      })
      .eq('id', id)

    if (error) throw error

    return { success: true }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
