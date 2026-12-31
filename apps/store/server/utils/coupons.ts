// 🎟️ Cupones — lógica compartida (validación y cálculo de descuento).
// Usada por el endpoint de validación y por /api/checkout/create para que
// el descuento se calcule SIEMPRE en el servidor (nunca confiar en el cliente).

export interface CouponRecord {
  id: string
  code: string
  discount_type: 'percentage' | 'fixed_amount' | 'free_shipping'
  discount_value: number
  minimum_order_amount: number
  usage_limit: number | null
  usage_count: number
  max_uses_per_customer: number | null
  starts_at: string | null
  ends_at: string | null
  is_active: boolean
  /** true = solo aplica a clientes sin compras previas (primer pedido) */
  new_customer_only?: boolean
}

// Busca un cupón activo y válido para el subtotal dado (sin envío).
// Si el cupón tiene `max_uses_per_customer`, valida que el cliente (por email
// normalizado) no haya agotado sus usos.
export async function findValidCoupon(
  supabaseAdmin: any,
  code: string | null | undefined,
  subtotal: number,
  customerEmail?: string | null,
  customerPhone?: string | null
): Promise<CouponRecord | null> {
  const normalized = String(code || '').trim().toUpperCase()
  if (!normalized) return null

  const { data, error } = await supabaseAdmin
    .from('coupons')
    .select('*')
    .eq('code', normalized)
    .maybeSingle()

  if (error || !data) return null
  if (data.is_active !== true) return null

  const now = new Date()
  if (data.starts_at && new Date(data.starts_at) > now) return null
  if (data.ends_at && new Date(data.ends_at) < now) return null
  if (data.usage_limit != null && (Number(data.usage_count) || 0) >= Number(data.usage_limit)) return null
  if (data.minimum_order_amount && subtotal < Number(data.minimum_order_amount)) return null

  // Límite por cliente (opcional). Se compara contra el email normalizado.
  const maxPerCustomer = Number(data.max_uses_per_customer)
  if (maxPerCustomer > 0) {
    const normalizedEmail = String(customerEmail || '').trim().toLowerCase()
    // Sin correo no podemos identificar al cliente; el checkout re-valida con
    // el correo real antes de cobrar (create.post.ts) y ahí sí se aplica.
    if (normalizedEmail) {
      try {
        const { count, error: usageError } = await supabaseAdmin
          .from('coupon_usages')
          .select('id', { count: 'exact', head: true })
          .eq('coupon_id', data.id)
          .eq('customer_email', normalizedEmail)

        if (!usageError && (count || 0) >= maxPerCustomer) return null
      } catch (e: any) {
        // Tabla aún no migrada: no bloqueamos el cupón por este motivo.
        console.warn('No se pudo verificar usos por cliente del cupón:', e?.message)
      }
    }
  }

  // Solo nuevos clientes (primer pedido). Se valida contra `customers`
  // (total_orders > 0). Sin correo no podemos verificar; el checkout re-valida
  // con el correo real antes de cobrar (create.post.ts).
  if (data.new_customer_only === true) {
    const normalizedEmail = String(customerEmail || '').trim().toLowerCase()
    if (normalizedEmail) {
      try {
        const { data: existingCustomer } = await supabaseAdmin
          .from('customers')
          .select('id')
          .ilike('email', normalizedEmail)
          .gt('total_orders', 0)
          .limit(1)

        if (existingCustomer && existingCustomer.length > 0) return null

        // Anti-abuso: también bloqueamos a quien ya compró con OTRO correo
        // pero el mismo teléfono (o tiene pedidos pagados). `has_prior_purchase`
        // compara el teléfono normalizado a 10 dígitos (migración 062).
        const { data: priorPurchase, error: priorError } = await supabaseAdmin.rpc('has_prior_purchase', {
          p_email: normalizedEmail,
          p_phone: String(customerPhone || ''),
        })
        if (!priorError && priorPurchase === true) return null
      } catch (e: any) {
        // Columna/tabla aún no migrada: no bloqueamos el cupón por este motivo.
        console.warn('No se pudo verificar si el cliente es nuevo:', e?.message)
      }
    }
  }

  return data as CouponRecord
}

// Calcula el descuento en pesos para un cupón ya validado.
// `shipping` solo se usa para el tipo `free_shipping`.
export function computeDiscount(
  coupon: CouponRecord,
  subtotal: number,
  shipping: number
): number {
  const value = Number(coupon.discount_value) || 0

  if (coupon.discount_type === 'percentage') {
    const amount = (subtotal * value) / 100
    return Math.min(subtotal, Math.round(amount * 100) / 100)
  }
  if (coupon.discount_type === 'fixed_amount') {
    return Math.min(subtotal, Math.max(0, value))
  }
  if (coupon.discount_type === 'free_shipping') {
    return Math.max(0, shipping)
  }
  return 0
}
