import { createClient } from '@supabase/supabase-js'

// 🛒 Actualiza el estado de un carrito abandonado (ej. marcar como contactado)
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!id) {
    throw createError({ statusCode: 400, message: 'Falta el id del carrito' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const update: Record<string, any> = {
    updated_at: new Date().toISOString(),
  }
  if (body.status) update.status = body.status
  if (body.status === 'contacted') update.contacted_at = new Date().toISOString()

  const { data, error } = await supabaseAdmin
    .from('abandoned_carts')
    .update(update)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('Error actualizando carrito abandonado:', error.message)
    throw createError({ statusCode: 500, message: error.message })
  }

  return { cart: data }
})
