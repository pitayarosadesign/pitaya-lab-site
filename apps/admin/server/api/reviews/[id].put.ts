// 💬 Admin - Actualizar reseña (aprobar)
import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Falta el id de la reseña' })
  }

  if (!config.public.supabaseUrl || !config.supabaseServiceKey) {
    throw createError({ statusCode: 500, message: 'Supabase no configurado' })
  }

  const body = await readBody(event)

  // Actualiza solo los campos enviados: status, product_id y verified_purchase.
  const updates: Record<string, any> = { updated_at: new Date().toISOString() }
  if (typeof body.status === 'string' && body.status) {
    updates.status = body.status
  }
  if (Object.prototype.hasOwnProperty.call(body, 'product_id')) {
    updates.product_id = body.product_id || null
  }
  if (Object.prototype.hasOwnProperty.call(body, 'verified_purchase')) {
    updates.verified_purchase = !!body.verified_purchase
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabaseAdmin
    .from('reviews')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    console.error('Error actualizando reseña:', error)
    throw createError({ statusCode: 500, message: error.message })
  }

  return { review: data }
})
