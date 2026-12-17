/**
 * Resolución de descuento porcentual de producto.
 *
 * Un producto puede tener `discount_percent` (ej. 5) que aplica a TODAS sus
 * variantes SIN reescribir los precios base. Al leer el producto se calcula:
 *   - price final = base × (1 - pct/100), redondeado a 2 decimales
 *   - precio tachado = base (el precio original, como "antes/ahora")
 *
 * Cuando no hay descuento activo, se devuelve el precio base tal cual y el
 * compare-at manual que tenga el ítem (variante o producto).
 */

export interface ResolvedPrice {
  price: number | null
  compareAtPrice: number | null
}

/**
 * Resuelve el par { price, compareAtPrice } para un ítem (producto o variante).
 *
 * @param basePrice      precio base del ítem (antes de descuento)
 * @param compareAtPrice precio tachado manual (opcional); se ignora si hay % activo
 * @param discountPercent % de descuento del producto (0 o null = sin descuento)
 */
export function resolvePrice(
  basePrice: number | string | null | undefined,
  compareAtPrice: number | string | null | undefined,
  discountPercent: number | string | null | undefined,
): ResolvedPrice {
  const base = Number(basePrice)
  if (!Number.isFinite(base) || base <= 0) {
    return { price: null, compareAtPrice: null }
  }

  const pct = Number(discountPercent)
  if (!Number.isFinite(pct) || pct <= 0) {
    const compare = compareAtPrice != null ? Number(compareAtPrice) : NaN
    return {
      price: base,
      compareAtPrice: Number.isFinite(compare) && compare > 0 ? compare : null,
    }
  }

  const clamped = Math.min(100, Math.max(0, pct))
  const price = Math.round(base * (1 - clamped / 100) * 100) / 100
  return { price, compareAtPrice: base }
}
