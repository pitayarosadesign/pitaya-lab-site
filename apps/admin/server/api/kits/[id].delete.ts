import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // kit_items y product_variants se eliminan en cascada (ON DELETE CASCADE).
  const { error } = await supabaseAdmin.from('products').delete().eq('id', id).eq('is_kit', true)
  if (error) throw createError({ statusCode: 500, message: error.message })

  return { success: true }
})
