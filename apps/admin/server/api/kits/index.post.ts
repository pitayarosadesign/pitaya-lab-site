import { createClient } from '@supabase/supabase-js'

function slugify(s: string) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const name = String(body.name || '').trim()
  const sku = String(body.sku || '').trim().toUpperCase()
  if (!name || !sku) throw createError({ statusCode: 400, message: 'Nombre y SKU son obligatorios' })

  const slug = String(body.slug || '').trim() || slugify(name)
  const price = Number(body.price) || 0

  const { data: product, error } = await supabaseAdmin
    .from('products')
    .insert({
      sku,
      name,
      slug,
      subtitle: body.subtitle || null,
      description: body.description || null,
      price,
      compare_at_price: Number(body.compareAtPrice) || null,
      stock: 0,
      is_kit: true,
      is_active: body.is_active !== false,
      is_seasonal: !!body.is_seasonal,
      sales_channel: 'directa',
      brand: 'PITAYA LAB',
      google_condition: 'new',
    })
    .select()
    .single()
  if (error) throw createError({ statusCode: 500, message: error.message })

  // Variante espejo (mismo SKU) para que el sync/webhook resuelvan envia_variant_id.
  await supabaseAdmin.from('product_variants').insert({
    product_id: product.id,
    name,
    sku,
    price,
    compare_at_price: Number(body.compareAtPrice) || null,
    stock: 0,
    is_active: true,
    sort_order: 0,
  })

  // Imagen principal (opcional)
  if (body.image?.data) {
    const url = await uploadProductImage(supabaseAdmin, product.id, body.image, 0)
    await supabaseAdmin.from('product_images').insert({
      product_id: product.id,
      url,
      alt_text: name,
      sort_order: 0,
      is_primary: true,
    })
  }

  const components = Array.isArray(body.components)
    ? body.components.filter((c: any) => c?.component_variant_id)
    : []
  if (components.length) {
    const rows = components.map((c: any, i: number) => ({
      kit_product_id: product.id,
      component_variant_id: c.component_variant_id,
      quantity: Math.max(1, Number(c.quantity) || 1),
      sort_order: i,
    }))
    const { error: kerr } = await supabaseAdmin.from('kit_items').insert(rows)
    if (kerr) throw createError({ statusCode: 500, message: kerr.message })
  }

  return { success: true, product }
})
