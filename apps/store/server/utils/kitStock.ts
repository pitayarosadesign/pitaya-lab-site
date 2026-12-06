import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Disponibilidad de kits virtuales.
 *
 * Un kit (products.is_kit = true) no tiene stock propio: su disponibilidad se
 * calcula como el mínimo de "cuántas piezas se pueden armar" con el stock de
 * sus componentes (kit_items). Devuelve un Map<productId, { stock, components }>
 * solo para los productos que son kits.
 *
 * Resiliente: si la migración 044 (tabla kit_items / columna is_kit) aún no se
 * aplicó en la BD, devuelve un Map vacío para no romper los endpoints del store.
 */
export async function getKitStockMap(
  supabase: SupabaseClient,
  productIds: string[],
): Promise<Map<string, { stock: number; components: any[] }>> {
  const map = new Map<string, { stock: number; components: any[] }>()
  const ids = [...new Set((productIds || []).filter(Boolean))]
  if (!ids.length) return map

  try {
    const { data: kits } = await supabase
      .from('products')
      .select('id, name, stock')
      .eq('is_kit', true)
      .in('id', ids)

    const kitIds = (kits || []).map((k: any) => k.id)
    if (!kitIds.length) return map

    const { data: items } = await supabase
      .from('kit_items')
      .select('kit_product_id, component_product_id, quantity, sort_order')
      .in('kit_product_id', kitIds)
      .order('sort_order')

    if (!items || items.length === 0) {
      for (const k of kits || []) map.set(k.id, { stock: 0, components: [] })
      return map
    }

    const componentIds = [...new Set(items.map((i: any) => i.component_product_id))]
    const { data: comps } = await supabase
      .from('products')
      .select('id, name, sku, stock')
      .in('id', componentIds)
    const compMap = new Map((comps || []).map((c: any) => [c.id, c]))

    for (const k of kits || []) {
      const kitItems = items.filter((i: any) => i.kit_product_id === k.id)
      let stock = Number.POSITIVE_INFINITY
      const components: any[] = []

      for (const it of kitItems) {
        const c = compMap.get(it.component_product_id)
        const available = Math.max(0, Number(c?.stock) || 0)
        const quantity = Math.max(1, Number(it.quantity) || 1)
        const canMake = Math.floor(available / quantity)
        stock = Math.min(stock, canMake)
        components.push({
          productId: c?.id || it.component_product_id,
          name: c?.name || null,
          sku: c?.sku || null,
          quantity,
          available,
          canMake,
        })
      }

      if (!Number.isFinite(stock)) stock = 0
      map.set(k.id, { stock, components })
    }
  } catch (e) {
    // Migración 044 no aplicada aún u otro error: sin kits, no romper el store.
    console.warn('[kitStock] No se pudo calcular stock de kits:', (e as Error)?.message)
  }

  return map
}
