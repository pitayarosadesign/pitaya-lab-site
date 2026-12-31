import { createClient } from '@supabase/supabase-js'

// 🎁 Pop-up de bienvenida (10% primer pedido): captura nombre + correo del
// visitante y lo registra en la base de clientes (customers) con 0 compras,
// para que aparezca en el panel admin. Solo entrega el código a correos que
// aún NO estén registrados (el cupón es válido únicamente para nuevos
// clientes). El descuento real se valida igualmente en el servidor al pagar
// (findValidCoupon + new_customer_only), nunca aquí.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const email = String(body?.email || '').trim().toLowerCase()
  const name = String(body?.name || '').trim()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({ statusCode: 400, message: 'Ingresa un correo válido' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // Solo nuevos clientes: si el correo ya está registrado en la base, no se
  // entrega el código (evita reclamar el cupón con un correo existente).
  const { data: existing } = await supabaseAdmin
    .from('customers')
    .select('id')
    .ilike('email', email)
    .limit(1)

  if (existing && existing.length > 0) {
    throw createError({
      statusCode: 409,
      message: 'Este correo ya está registrado. El cupón es solo para nuevos clientes.',
    })
  }

  // Nombre sencillo → se divide en nombre/apellido (sin exigir nombre completo).
  const nameParts = name.split(/\s+/).filter(Boolean)
  const first_name = nameParts[0] || null
  const last_name = nameParts.slice(1).join(' ') || null

  const { error: insertError } = await supabaseAdmin
    .from('customers')
    .insert({
      email,
      first_name,
      last_name,
      total_orders: 0,
      total_spent: 0,
    })

  if (insertError) {
    // 23505 = email duplicado (condición de carrera / UNIQUE en customers).
    if (insertError.code === '23505') {
      throw createError({
        statusCode: 409,
        message: 'Este correo ya está registrado. El cupón es solo para nuevos clientes.',
      })
    }
    console.error('Error guardando cliente de bienvenida:', insertError.message)
    throw createError({ statusCode: 500, message: 'No se pudo guardar tu correo' })
  }

  const code = String(config.public.welcomeCouponCode || 'BIENVENIDO10').trim().toUpperCase()

  return { ok: true, code }
})
