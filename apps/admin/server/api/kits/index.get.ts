import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async () => {
  const config = useRuntimeConfig()
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const [{ data: products }, { data: items }, { data: comps }] = await Promise.all([
    supabaseAdmin.from('products').select('id, sku, name, slug, price, subtitle, is_active, is_kit').eq('is_kit', true).order('name'),
    supabaseAdmin.from('kit_items').select('id, kit_product_id, component_product_id, quantity, sort_order'),
    supabaseAdmin.from('products').select('id, name, sku, stock'),
  ])

  const compMap = new Map((comps || []).map((c: any) => [c.id, c]))

  const kits = (products || []).map((p: any) => {
    const its = (items || [])
      .filter((i: any) => i.kit_product_id === p.id)
      .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))

    let stock = Number.POSITIVE_INFINITY
    const components = its.map((it: any) => {
      const c = compMap.get(it.component_product_id)
      const available = Math.max(0, Number(c?.stock) || 0)
      const quantity = Math.max(1, Number(it.quantity) || 1)
      const canMake = Math.floor(available / quantity)
      stock = Math.min(stock, canMake)
      return {
        id: it.id,
        component_product_id: it.component_product_id,
        name: c?.name || null,
        sku: c?.sku || null,
        quantity,
        available,
        canMake,
      }
    })
    if (!Number.isFinite(stock)) stock = 0

    return { ...p, stock, components }
  })

  return { kits }
})
