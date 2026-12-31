// ⭐ Lealtad — puntos por compra y canje por cupones exclusivos.
// Lo usan el webhook de Stripe (otorgar), /api/loyalty/account (consultar) y
// /api/loyalty/redeem (canjear). El saldo SIEMPRE se mueve en el servidor.

export interface LoyaltyConfig {
  enabled: boolean
  /** Cuántos pesos MXN equivalen a 1 punto (ej. 10 = 1 punto por cada $10). */
  mxn_per_point: number
  /** Saldo mínimo para poder canjear (0 = sin mínimo). */
  min_redeem_points: number
}

export interface LoyaltyReward {
  id: string
  name: string
  description: string | null
  points_cost: number
  discount_type: 'percentage' | 'fixed_amount' | 'free_shipping'
  discount_value: number
  minimum_order_amount: number
  validity_days: number
  is_active: boolean
}

const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  enabled: true,
  mxn_per_point: 10,
  min_redeem_points: 0,
}

export function normalizeLoyaltyEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase()
}

// El teléfono se compara a 10 dígitos para que "+52 1 55 1234 5678" y
// "5512345678" cuenten como el mismo cliente.
export function normalizeLoyaltyPhone(phone?: string | null): string {
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('52')) digits = digits.slice(2)
  if (digits.length === 13 && digits.startsWith('521')) digits = digits.slice(3)
  return digits.length >= 10 ? digits.slice(-10) : ''
}

export async function getLoyaltyConfig(supabaseAdmin: any): Promise<LoyaltyConfig> {
  try {
    const { data } = await supabaseAdmin
      .from('site_config')
      .select('value')
      .eq('key', 'loyalty_config')
      .maybeSingle()

    const v = data?.value || {}
    const mxnPerPoint = Number(v.mxn_per_point)
    return {
      enabled: v.enabled !== false,
      mxn_per_point: mxnPerPoint > 0 ? mxnPerPoint : DEFAULT_LOYALTY_CONFIG.mxn_per_point,
      min_redeem_points: Number(v.min_redeem_points) || 0,
    }
  } catch (e: any) {
    // Tabla/columna aún sin migrar: no rompemos el flujo por la config.
    console.warn('No se pudo leer loyalty_config:', e?.message)
    return { ...DEFAULT_LOYALTY_CONFIG }
  }
}

export function computePointsForTotal(total: number, config: LoyaltyConfig): number {
  if (!config.enabled) return 0
  const amount = Number(total) || 0
  if (amount <= 0) return 0
  return Math.floor(amount / config.mxn_per_point)
}

// Busca al cliente por correo (comparación sin distinguir mayúsculas).
export async function findLoyaltyCustomer(supabaseAdmin: any, email: string) {
  const normalized = normalizeLoyaltyEmail(email)
  if (!normalized) return null

  const { data, error } = await supabaseAdmin
    .from('customers')
    .select('id, email, first_name, loyalty_points')
    .ilike('email', normalized)
    .limit(1)

  if (error || !data?.length) return null
  return data[0]
}

// Otorga los puntos de un pedido pagado. Idempotente: el índice único
// (order_id, type='earned') impide acreditar dos veces el mismo pedido si
// Stripe reintenta el webhook.
export async function awardPointsForOrder(
  supabaseAdmin: any,
  params: { orderId?: string | null; email?: string | null; total?: number | null }
): Promise<{ awarded: number; balance: number | null }> {
  const email = normalizeLoyaltyEmail(params.email)
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { awarded: 0, balance: null }

  const config = await getLoyaltyConfig(supabaseAdmin)
  const points = computePointsForTotal(Number(params.total) || 0, config)
  if (points <= 0) return { awarded: 0, balance: null }

  let customer = await findLoyaltyCustomer(supabaseAdmin, email)
  if (!customer) {
    // El webhook ya crea el cliente, pero si el upsert falló lo creamos aquí
    // para no perder los puntos del pedido.
    const { data: created } = await supabaseAdmin
      .from('customers')
      .insert({ email, total_orders: 1, total_spent: Number(params.total) || 0 })
      .select('id, email, loyalty_points')
      .single()
    customer = created
  }
  if (!customer?.id) return { awarded: 0, balance: null }

  // ¿Ya se acreditaron los puntos de este pedido?
  if (params.orderId) {
    const { data: existing } = await supabaseAdmin
      .from('loyalty_transactions')
      .select('id')
      .eq('order_id', params.orderId)
      .eq('type', 'earned')
      .limit(1)
    if (existing?.length) {
      const { data: current } = await supabaseAdmin
        .from('customers')
        .select('loyalty_points')
        .eq('id', customer.id)
        .maybeSingle()
      return { awarded: 0, balance: Number(current?.loyalty_points) || 0 }
    }
  }

  const { error: ledgerError } = await supabaseAdmin
    .from('loyalty_transactions')
    .insert({
      customer_id: customer.id,
      customer_email: email,
      order_id: params.orderId || null,
      type: 'earned',
      points,
      description: `Compra por $${(Number(params.total) || 0).toFixed(2)} MXN`,
    })

  // 23505 = choque con el índice único → ya estaba acreditado (reintento).
  if (ledgerError) {
    if (ledgerError.code === '23505') return { awarded: 0, balance: null }
    throw new Error(ledgerError.message)
  }

  const { data: newBalance } = await supabaseAdmin.rpc('adjust_loyalty_points', {
    p_customer_id: customer.id,
    p_delta: points,
  })

  return { awarded: points, balance: newBalance != null ? Number(newBalance) : null }
}

// Genera un código único para el cupón que se entrega al canjear puntos.
async function generateRewardCouponCode(supabaseAdmin: any): Promise<string> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 6; attempt++) {
    let suffix = ''
    for (let i = 0; i < 6; i++) suffix += chars.charAt(Math.floor(Math.random() * chars.length))
    const code = `PTS${suffix}`
    const { data } = await supabaseAdmin
      .from('coupons')
      .select('id')
      .eq('code', code)
      .maybeSingle()
    if (!data) return code
  }
  throw new Error('No se pudo generar un código de cupón único')
}

// Canjea una recompensa: valida saldo, descuenta puntos y genera un cupón
// exclusivo de un solo uso en `coupons`.
export async function redeemLoyaltyReward(
  supabaseAdmin: any,
  params: { email: string; rewardId: string }
): Promise<{ code: string; reward: LoyaltyReward; balance: number }> {
  const email = normalizeLoyaltyEmail(params.email)

  const { data: reward, error: rewardError } = await supabaseAdmin
    .from('loyalty_rewards')
    .select('*')
    .eq('id', params.rewardId)
    .maybeSingle()

  if (rewardError || !reward) throw createError({ statusCode: 404, message: 'Recompensa no encontrada' })
  if (reward.is_active !== true) throw createError({ statusCode: 400, message: 'Esta recompensa no está disponible' })

  const customer = await findLoyaltyCustomer(supabaseAdmin, email)
  if (!customer?.id) throw createError({ statusCode: 404, message: 'No encontramos tu cuenta de puntos' })

  const cost = Number(reward.points_cost) || 0
  const balance = Number(customer.loyalty_points) || 0
  if (cost <= 0) throw createError({ statusCode: 400, message: 'Recompensa inválida' })
  if (balance < cost) {
    throw createError({
      statusCode: 400,
      message: `Te faltan ${cost - balance} puntos para canjear "${reward.name}"`,
    })
  }

  const config = await getLoyaltyConfig(supabaseAdmin)
  if (config.min_redeem_points > 0 && balance < config.min_redeem_points) {
    throw createError({
      statusCode: 400,
      message: `Necesitas al menos ${config.min_redeem_points} puntos para canjear`,
    })
  }

  // Descuento atómico: la función SQL devuelve NULL si el saldo no alcanza.
  const { data: newBalance } = await supabaseAdmin.rpc('adjust_loyalty_points', {
    p_customer_id: customer.id,
    p_delta: -cost,
  })
  if (newBalance == null) {
    throw createError({ statusCode: 400, message: 'No tienes puntos suficientes para esta recompensa' })
  }

  const code = await generateRewardCouponCode(supabaseAdmin)
  const validityDays = Number(reward.validity_days) > 0 ? Number(reward.validity_days) : 60
  const expiresAt = new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000).toISOString()

  const { error: couponError } = await supabaseAdmin
    .from('coupons')
    .insert({
      code,
      description: `Recompensa de lealtad: ${reward.name}`,
      discount_type: reward.discount_type,
      discount_value: Number(reward.discount_value) || 0,
      minimum_order_amount: Number(reward.minimum_order_amount) || 0,
      usage_limit: 1,
      max_uses_per_customer: 1,
      starts_at: new Date().toISOString(),
      ends_at: expiresAt,
      is_active: true,
      new_customer_only: false,
    })

  if (couponError) {
    // Devolvemos los puntos para no cobrarle al cliente un cupón que no existe.
    await supabaseAdmin.rpc('adjust_loyalty_points', {
      p_customer_id: customer.id,
      p_delta: cost,
    })
    throw createError({ statusCode: 500, message: `No se pudo crear tu cupón: ${couponError.message}` })
  }

  await supabaseAdmin
    .from('loyalty_transactions')
    .insert({
      customer_id: customer.id,
      customer_email: email,
      type: 'redeemed',
      points: -cost,
      description: `Canje: ${reward.name}`,
      reward_id: reward.id,
      coupon_code: code,
    })

  return {
    code,
    reward: reward as LoyaltyReward,
    balance: Number(newBalance),
  }
}
