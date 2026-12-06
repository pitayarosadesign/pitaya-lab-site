import { createClient } from '@supabase/supabase-js'

/**
 * GET /api/kits/stock?ids=uuid1&ids=uuid2
 * Devuelve el stock virtual de los kits indicados (service role).
 * Necesario para el cliente (storefront), donde `kit_items` está protegido
 * por RLS y la llave anónima no puede leerlo directamente.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const q = getQuery(event)
  const rawIds = q.ids
  const ids = (Array.isArray(rawIds) ? rawIds : rawIds ? [rawIds] : [])
    .map(String)
    .filter(Boolean)

  const supabase = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const map = await getKitStockMap(supabase, ids)
  const stock: Record<string, number> = {}
  for (const [id, v] of map) stock[id] = v.stock

  return { stock }
})
