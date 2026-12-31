import { createClient } from '@supabase/supabase-js'
import {
  getLoyaltyConfig,
  normalizeLoyaltyEmail,
  findLoyaltyCustomer,
} from '../../utils/loyalty'
import { verifyLoyaltyToken } from '../../utils/loyaltyToken'

// ⭐ Lealtad — consulta el saldo de puntos, el historial reciente y las
// recompensas disponibles.
//
// Requiere el TOKEN FIRMADO que viaja en el correo de confirmación
// (`/lealtad?token=...`). Ya no se acepta un email suelto: sin token, cualquiera
// podría enumerar correos y leer el saldo de otra persona.
// No devuelve números de pedido, direcciones ni códigos de cupón.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const token = String(body?.token || '').trim()

  const payload = verifyLoyaltyToken(token, config.loyaltyTokenSecret)
  if (!payload) {
    throw createError({
      statusCode: 401,
      message: 'Tu enlace de puntos expiró o no es válido. Usa el enlace de tu último correo de confirmación.',
    })
  }

  const email = normalizeLoyaltyEmail(payload.email)

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const loyaltyConfig = await getLoyaltyConfig(supabaseAdmin)

  try {
    const customer = await findLoyaltyCustomer(supabaseAdmin, email)

    const { data: rewards } = await supabaseAdmin
      .from('loyalty_rewards')
      .select('id, name, description, points_cost, discount_type, discount_value, minimum_order_amount, validity_days, is_active')
      .eq('is_active', true)
      .order('points_cost', { ascending: true })

    if (!customer?.id) {
      return {
        found: false,
        email,
        enabled: loyaltyConfig.enabled,
        points: 0,
        mxn_per_point: loyaltyConfig.mxn_per_point,
        rewards: rewards || [],
        transactions: [],
      }
    }

    // ⚠️ NO devolvemos `coupon_code`: es el valor canjeable del cupón y se
    // revela una sola vez, en la respuesta de /api/loyalty/redeem.
    const { data: transactions } = await supabaseAdmin
      .from('loyalty_transactions')
      .select('id, type, points, description, created_at')
      .eq('customer_id', customer.id)
      .order('created_at', { ascending: false })
      .limit(20)

    return {
      found: true,
      email,
      enabled: loyaltyConfig.enabled,
      points: Number(customer.loyalty_points) || 0,
      mxn_per_point: loyaltyConfig.mxn_per_point,
      min_redeem_points: loyaltyConfig.min_redeem_points,
      rewards: rewards || [],
      transactions: transactions || [],
    }
  } catch (e: any) {
    console.error('Error consultando puntos de lealtad:', e?.message)
    throw createError({ statusCode: 500, message: 'No se pudo consultar tu saldo de puntos' })
  }
})
