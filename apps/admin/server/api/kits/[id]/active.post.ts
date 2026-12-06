import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { error } = await supabaseAdmin
    .from('products')
    .update({ is_active: !!body.is_active })
    .eq('id', id)
    .eq('is_kit', true)

  if (error) throw createError({ statusCode: 500, message: error.message })
  return { success: true }
})
