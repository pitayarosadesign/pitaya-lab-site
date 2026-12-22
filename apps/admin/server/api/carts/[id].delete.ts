import { createClient } from '@supabase/supabase-js'

// 🗑️ Elimina de forma permanente un carrito abandonado.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Falta el id del carrito' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { error } = await supabaseAdmin
    .from('abandoned_carts')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error eliminando carrito abandonado:', error.message)
    throw createError({ statusCode: 500, message: error.message })
  }

  return { deleted: true }
})
