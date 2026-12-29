import { createClient } from '@supabase/supabase-js'

// 🎁 Pop-up de bienvenida (10% primer pedido): captura el email del visitante
// y lo guarda en newsletter_subscribers. Devuelve el código del cupón para
// confirmar en el front. El descuento real se valida en el servidor al pagar
// (findValidCoupon + new_customer_only), nunca aquí.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const email = String(body?.email || '').trim().toLowerCase()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({ statusCode: 400, message: 'Ingresa un correo válido' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // Upsert manual (check-then-insert) para no depender de un UNIQUE en la tabla.
  const { data: existing } = await supabaseAdmin
    .from('newsletter_subscribers')
    .select('id')
    .eq('email', email)
    .maybeSingle()

  if (!existing) {
    const { error: insertError } = await supabaseAdmin
      .from('newsletter_subscribers')
      .insert({ email })
    if (insertError) {
      console.error('Error guardando suscriptor de bienvenida:', insertError.message)
      throw createError({ statusCode: 500, message: 'No se pudo guardar tu correo' })
    }
  }

  const code = String(config.public.welcomeCouponCode || 'BIENVENIDO10').trim().toUpperCase()

  return { ok: true, code }
})
