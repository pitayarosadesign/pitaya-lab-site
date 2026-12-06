import { createClient } from '@supabase/supabase-js'

function csvField(v: any): string {
  const s = String(v ?? '')
  return '"' + s.replace(/"/g, '""') + '"'
}

/**
 * GET /api/kits/export-envia
 * Descarga la plantilla masiva de Envía Fulfillment para "Agregar kit".
 * Columnas: Kit | Bundle Sku | Producto | SKU del producto | Cantidad
 * (una fila por componente-variante; nombre y SKU del kit repetidos).
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const supabaseAdmin = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const [{ data: kits }, { data: items }, { data: variants }] = await Promise.all([
    supabaseAdmin.from('products').select('id, name, sku').eq('is_kit', true).order('name'),
    supabaseAdmin.from('kit_items').select('kit_product_id, component_variant_id, quantity, sort_order'),
    supabaseAdmin.from('product_variants').select('id, name, sku'),
  ])

  const varById = new Map((variants || []).map((v: any) => [v.id, v]))

  const rows: string[] = [
    [csvField('Kit'), csvField('Bundle Sku'), csvField('Producto'), csvField('SKU del producto'), csvField('Cantidad')].join(','),
  ]

  for (const kit of kits || []) {
    const its = (items || [])
      .filter((i: any) => i.kit_product_id === kit.id)
      .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))

    for (const it of its) {
      const v = varById.get(it.component_variant_id)
      rows.push([
        csvField(kit.name),
        csvField(kit.sku),
        csvField(v?.name || ''),
        csvField(v?.sku || ''),
        csvField(it.quantity),
      ].join(','))
    }
  }

  setResponseHeaders(event, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="kits-envia.csv"',
  })

  // BOM para que Excel detecte UTF-8 (acentos correctos).
  return '\uFEFF' + rows.join('\r\n')
})
