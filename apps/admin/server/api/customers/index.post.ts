import { createClient } from '@supabase/supabase-js'

// 👥 Crea un cliente/contacto sin orden asociada.
// Útil para registros manuales (ventas por Clip/WhatsApp fuera de Stripe,
// correcciones de datos, etc.). No crea orden, por lo que no afecta los
// reportes de ventas ni la contabilidad.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  if (!config.public.supabaseUrl || !config.supabaseServiceKey) {
    throw createError({ statusCode: 500, message: 'Supabase no configurado' })
  }

  const body = await readBody(event).catch(() => ({}))

  const email = String(body.email || '').trim().toLowerCase()
  const first_name = String(body.first_name || '').trim()
  const last_name = String(body.last_name || '').trim()
  const phone = String(body.phone || '').trim()
  const notes = String(body.notes || '').trim()

  if (!email) {
    throw createError({ statusCode: 400, message: 'El email es obligatorio.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({ statusCode: 400, message: 'El email no tiene un formato válido.' })
  }

  // Domicilio en texto libre → se guarda en shipping_address.line1
  const address = String(body.address || '').trim()
  const shipping_address = address ? { line1: address } : null

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabaseAdmin
    .from('customers')
    .insert({
      email,
      first_name: first_name || null,
      last_name: last_name || null,
      phone: phone || null,
      shipping_address,
      notes: notes || null,
    })
    .select('*')
    .single()

  if (error) {
    console.error('Error creando cliente:', error)
    const message = error.code === '23505'
      ? 'Ya existe un cliente con ese email.'
      : error.message
    throw createError({ statusCode: 500, message })
  }

  return { customer: data }
})
