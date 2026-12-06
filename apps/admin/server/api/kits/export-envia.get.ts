import { createClient } from '@supabase/supabase-js'
import { buildXlsx } from '../../utils/xlsx'

/**
 * GET /api/kits/export-envia
 * Descarga la plantilla masiva de Envía Fulfillment para "Agregar kit" (.xlsx).
 * Columnas: Bundle SKU* | Bundle Name | Product SKU* | Product Quantity
 * - El SKU y nombre del kit van solo en la primera fila del kit (resto en blanco).
 * - Product SKU* usa el SKU de la variante componente.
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

  const rows: (string | number)[][] = [
    ['Bundle SKU*', 'Bundle Name', 'Product SKU*', 'Product Quantity'],
  ]

  for (const kit of kits || []) {
    const its = (items || [])
      .filter((i: any) => i.kit_product_id === kit.id)
      .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))

    its.forEach((it: any, idx: number) => {
      const v = varById.get(it.component_variant_id)
      rows.push([
        idx === 0 ? String(kit.sku) : '',
        idx === 0 ? String(kit.name) : '',
        String(v?.sku || ''),
        Number(it.quantity) || 1,
      ])
    })
  }

  const buffer = buildXlsx(rows)

  setResponseHeaders(event, {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="kits-envia.xlsx"',
  })

  return buffer
})
