import { createClient } from '@supabase/supabase-js'
import { findValidCoupon, computeDiscount } from '../../utils/coupons'

// 🎟️ Valida un cupón y devuelve el descuento para un subtotal y envío dados.
// El cliente lo usa solo para mostrar; el cobro real se recalcula en el
// servidor al crear la sesión de Stripe.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const query = getQuery(event)

  const code = String(query.code || '').trim()
  const subtotal = Number(query.subtotal) || 0
  const shipping = Number(query.shipping) || 0
  const email = String(query.email || '').trim()
  const phone = String(query.phone || '').trim()

  if (!code) {
    return { valid: false, message: 'Ingresa un código de cupón' }
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const coupon = await findValidCoupon(supabaseAdmin, code, subtotal, email, phone)

  if (!coupon) {
    return { valid: false, message: 'Cupón inválido, vencido o no aplica a este pedido' }
  }

  const discount = computeDiscount(coupon, subtotal, shipping)

  return {
    valid: true,
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: Number(coupon.discount_value),
    discount,
  }
})
