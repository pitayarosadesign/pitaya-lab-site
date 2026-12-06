import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async () => {
  const config = useRuntimeConfig()
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const [{ data: products }, { data: items }, { data: variants }, { data: prodNames }] = await Promise.all([
    supabaseAdmin.from('products').select('id, sku, name, slug, price, compare_at_price, subtitle, description, is_active, is_seasonal, is_kit').eq('is_kit', true).order('name'),
    supabaseAdmin.from('kit_items').select('id, kit_product_id, component_variant_id, quantity, sort_order'),
    supabaseAdmin.from('product_variants').select('id, name, sku, stock, product_id'),
    supabaseAdmin.from('products').select('id, name'),
  ])

  const kitIds = (products || []).map((p: any) => p.id)

  const { data: images } = kitIds.length
    ? await supabaseAdmin.from('product_images').select('product_id, url, is_primary').in('product_id', kitIds)
    : { data: [] }

  const imgByKit = new Map<string, string>()
  const firstByKit = new Map<string, string>()
  for (const img of images || []) {
    if (img.is_primary) imgByKit.set(img.product_id, img.url)
    else if (!firstByKit.has(img.product_id)) firstByKit.set(img.product_id, img.url)
  }
  for (const [pid, url] of firstByKit) {
    if (!imgByKit.has(pid)) imgByKit.set(pid, url)
  }

  const varMap = new Map((variants || []).map((v: any) => [v.id, v]))
  const prodName = new Map((prodNames || []).map((p: any) => [p.id, p.name]))

  const kits = (products || []).map((p: any) => {
    const its = (items || [])
      .filter((i: any) => i.kit_product_id === p.id)
      .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))

    let stock = Number.POSITIVE_INFINITY
    const components = its.map((it: any) => {
      const v = varMap.get(it.component_variant_id)
      const available = Math.max(0, Number(v?.stock) || 0)
      const quantity = Math.max(1, Number(it.quantity) || 1)
      const canMake = Math.floor(available / quantity)
      stock = Math.min(stock, canMake)
      return {
        id: it.id,
        component_variant_id: it.component_variant_id,
        name: v?.name || null,
        sku: v?.sku || null,
        productName: prodName.get(v?.product_id) || null,
        quantity,
        available,
        canMake,
      }
    })
    if (!Number.isFinite(stock)) stock = 0

    return { ...p, stock, components, image: imgByKit.get(p.id) || null }
  })

  return { kits }
})
