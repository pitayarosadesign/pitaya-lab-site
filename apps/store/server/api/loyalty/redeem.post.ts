import { createClient } from '@supabase/supabase-js'
import { normalizeLoyaltyEmail, redeemLoyaltyReward } from '../../utils/loyalty'
import { verifyLoyaltyToken } from '../../utils/loyaltyToken'

// ⭐ Lealtad — canjea una recompensa por un cupón exclusivo de un solo uso.
// La identidad la da el TOKEN FIRMADO del correo de confirmación: ya no se pide
// el número de pedido (nadie lo recuerda y viaja en correos reenviados).
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const token = String(body?.token || '').trim()
  const rewardId = String(body?.rewardId || '').trim()

  const payload = verifyLoyaltyToken(token, config.loyaltyTokenSecret)
  if (!payload) {
    throw createError({
      statusCode: 401,
      message: 'Tu enlace de puntos expiró o no es válido. Usa el enlace de tu último correo de confirmación.',
    })
  }
  if (!rewardId) {
    throw createError({ statusCode: 400, message: 'Elige una recompensa' })
  }

  const email = normalizeLoyaltyEmail(payload.email)

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const result = await redeemLoyaltyReward(supabaseAdmin, { email, rewardId })

  return {
    ok: true,
    code: result.code,
    balance: result.balance,
    reward: {
      name: result.reward.name,
      discount_type: result.reward.discount_type,
      discount_value: Number(result.reward.discount_value),
      minimum_order_amount: Number(result.reward.minimum_order_amount),
      validity_days: result.reward.validity_days,
    },
  }
})
