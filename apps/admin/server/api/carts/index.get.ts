import { createClient } from '@supabase/supabase-js'

// 🛒 Lista los carritos abandonados (usa service_role para saltar RLS)
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { data, error } = await supabaseAdmin
      .from('abandoned_carts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)

    if (error) throw new Error(error.message)

    return { carts: data || [] }
  } catch (e) {
    console.error('Error en API carts:', e)
    throw createError({ statusCode: 500, message: e.message })
  }
})
