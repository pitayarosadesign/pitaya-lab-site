import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async () => {
  const config = useRuntimeConfig()
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const [{ data: variants }, { data: products }] = await Promise.all([
    supabaseAdmin.from('product_variants').select('id, name, sku, stock, price, product_id').eq('is_active', true).order('product_id'),
    supabaseAdmin.from('products').select('id, name').eq('is_active', true).eq('is_kit', false),
  ])

  const pName = new Map((products || []).map((p: any) => [p.id, p.name]))

  const components = (variants || [])
    .filter((v: any) => pName.has(v.product_id))
    .map((v: any) => {
      const productName = pName.get(v.product_id)
      return {
        id: v.id,
        name: v.name,
        sku: v.sku,
        stock: v.stock,
        price: v.price,
        productId: v.product_id,
        productName,
        label: `${productName} — ${v.name} (${v.sku}) · stock ${v.stock} · $${Number(v.price).toFixed(2)}`,
      }
    })

  return { components }
})
