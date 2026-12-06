import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Disponibilidad de kits virtuales.
 *
 * Un kit (products.is_kit = true) no tiene stock propio: su disponibilidad se
 * calcula como el mínimo de "cuántas piezas se pueden armar" con el stock de
 * sus componentes. Cada componente es una VARIANTE (product_variants) con su
 * propio SKU (ej. Room Spray 250 ml).
 *
 * Devuelve Map<productId, { stock, components }> solo para productos que son kits.
 * Resiliente: si la migración aún no está aplicada, devuelve Map vacío.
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
      .select('kit_product_id, component_variant_id, quantity, sort_order')
      .in('kit_product_id', kitIds)
      .order('sort_order')

    if (!items || items.length === 0) {
      for (const k of kits || []) map.set(k.id, { stock: 0, components: [] })
      return map
    }

    const variantIds = [...new Set(items.map((i: any) => i.component_variant_id))]
    const { data: variants } = await supabase
      .from('product_variants')
      .select('id, name, sku, stock, product_id')
      .in('id', variantIds)
    const varMap = new Map((variants || []).map((v: any) => [v.id, v]))

    for (const k of kits || []) {
      const kitItems = items.filter((i: any) => i.kit_product_id === k.id)
      let stock = Number.POSITIVE_INFINITY
      const components: any[] = []

      for (const it of kitItems) {
        const v = varMap.get(it.component_variant_id)
        const available = Math.max(0, Number(v?.stock) || 0)
        const quantity = Math.max(1, Number(it.quantity) || 1)
        const canMake = Math.floor(available / quantity)
        stock = Math.min(stock, canMake)
        components.push({
          variantId: v?.id || it.component_variant_id,
          name: v?.name || null,
          sku: v?.sku || null,
          quantity,
          available,
          canMake,
        })
      }

      if (!Number.isFinite(stock)) stock = 0
      map.set(k.id, { stock, components })
    }
  } catch (e) {
    console.warn('[kitStock] No se pudo calcular stock de kits:', (e as Error)?.message)
  }

  return map
}
