import { createClient } from '@supabase/supabase-js'
import { createEnviaFulfillmentProduct } from '../../utils/enviaFulfillment'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: p } = await supabaseAdmin
    .from('products')
    .select('id, name, sku, subtitle, description, price')
    .eq('id', body?.productId)
    .eq('is_kit', true)
    .single()
  if (!p) throw createError({ statusCode: 404, message: 'Kit no encontrado' })

  // Envía espera el body como ARRAY de productos y exige `units`.
  const created = await createEnviaFulfillmentProduct([
    {
      name: p.name,
      description: p.subtitle || p.description || '',
      price: Number(p.price) || 0,
      sku: p.sku,
      variants: [],
      units: { height: 'cm', length: 'cm', width: 'cm', weight: 'kg' },
    },
  ])

  return { success: true, data: created }
})
