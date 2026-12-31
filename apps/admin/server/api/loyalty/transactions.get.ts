import { createClient } from '@supabase/supabase-js'

// ⭐ Lealtad — movimientos recientes de puntos + totales del programa.
export default defineEventHandler(async () => {
  const config = useRuntimeConfig()

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { data, error } = await supabaseAdmin
      .from('loyalty_transactions')
      .select('id, customer_email, type, points, description, coupon_code, created_at')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) throw error

    const transactions = data || []

    // Totales del programa. El saldo vigente vive en customers.loyalty_points.
    const { data: customers } = await supabaseAdmin
      .from('customers')
      .select('loyalty_points')
      .gt('loyalty_points', 0)

    const outstanding = (customers || []).reduce((acc, c: any) => acc + (Number(c.loyalty_points) || 0), 0)
    const awarded = transactions
      .filter((t: any) => t.points > 0)
      .reduce((acc, t: any) => acc + (Number(t.points) || 0), 0)
    const redeemed = transactions
      .filter((t: any) => t.points < 0)
      .reduce((acc, t: any) => acc + Math.abs(Number(t.points) || 0), 0)

    return {
      transactions,
      stats: {
        outstanding,
        members: (customers || []).length,
        awarded,
        redeemed,
      },
    }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})
