import { createClient } from '@supabase/supabase-js'

// 👥 Actualiza datos básicos de un cliente (nombre, email, teléfono).
// Sirve para corregir errores de registro sin tocar métricas (órdenes/gasto).
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Falta el id del cliente' })
  }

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

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const updates: Record<string, any> = {
    email,
    first_name: first_name || null,
    last_name: last_name || null,
    phone: phone || null,
    notes: notes || null,
  }

  // Domicilio: solo se sobrescribe si el formulario lo envió explícitamente
  // (así no aplanamos direcciones estructuradas de Stripe sin editarlas).
  if (body.address !== undefined) {
    const address = String(body.address || '').trim()
    updates.shipping_address = address ? { line1: address } : null
  }

  const { data, error } = await supabaseAdmin
    .from('customers')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    console.error('Error actualizando cliente:', error)
    const message = error.code === '23505'
      ? 'Ya existe otro cliente con ese email.'
      : error.message
    throw createError({ statusCode: 500, message })
  }

  return { customer: data }
})
