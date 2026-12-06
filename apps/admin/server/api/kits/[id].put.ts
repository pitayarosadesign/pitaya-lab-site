import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const name = String(body.name || '').trim()
  if (!name) throw createError({ statusCode: 400, message: 'El nombre es obligatorio' })

  const patch: Record<string, any> = {
    name,
    subtitle: body.subtitle || null,
    description: body.description || null,
    price: Number(body.price) || 0,
    compare_at_price: Number(body.compareAtPrice) || null,
    is_active: body.is_active !== false,
    is_seasonal: !!body.is_seasonal,
  }
  if (body.sku) patch.sku = String(body.sku).trim().toUpperCase()

  const { error } = await supabaseAdmin.from('products').update(patch).eq('id', id).eq('is_kit', true)
  if (error) throw createError({ statusCode: 500, message: error.message })

  // Sincronizar la variante espejo (nombre, sku, precio, compare) para que el
  // detalle del kit muestre los valores actualizados.
  const variantPatch: Record<string, any> = {
    name,
    price: patch.price,
    compare_at_price: patch.compare_at_price,
  }
  if (patch.sku) variantPatch.sku = patch.sku
  await supabaseAdmin.from('product_variants').update(variantPatch).eq('product_id', id)

  // Imagen principal (opcional): reemplaza la anterior.
  if (body.image?.data) {
    await supabaseAdmin.from('product_images').delete().eq('product_id', id)
    const url = await uploadProductImage(supabaseAdmin, id, body.image, 0)
    await supabaseAdmin.from('product_images').insert({
      product_id: id,
      url,
      alt_text: name,
      sort_order: 0,
      is_primary: true,
    })
  }

  // Reemplazar componentes (borrar y volver a insertar).
  await supabaseAdmin.from('kit_items').delete().eq('kit_product_id', id)
  const components = Array.isArray(body.components)
    ? body.components.filter((c: any) => c?.component_variant_id)
    : []
  if (components.length) {
    const rows = components.map((c: any, i: number) => ({
      kit_product_id: id,
      component_variant_id: c.component_variant_id,
      quantity: Math.max(1, Number(c.quantity) || 1),
      sort_order: i,
    }))
    const { error: kerr } = await supabaseAdmin.from('kit_items').insert(rows)
    if (kerr) throw createError({ statusCode: 500, message: kerr.message })
  }

  return { success: true }
})
