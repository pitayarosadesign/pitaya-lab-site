/**
 * 🚚 PITAYA LAB — Envíos (fuente única de verdad)
 * ===============================================
 * Expone las reglas de envío de `site_config.shipping` (cargadas por el
 * `useSiteConfigStore`) junto con los cálculos derivados (progreso hacia el
 * envío gratis, "te faltan $X" y costo del envío).
 *
 * Ambos métodos —"Envío a domicilio" y "Recoge cerca de ti"— comparten la misma
 * regla: gratis desde `free_shipping_min` y tarifa plana `shipping_fee` por
 * debajo de ese monto.
 *
 * Carrito, checkout y ficha de producto DEBEN usar estos mismos valores para
 * que el mensaje y el cálculo sean idénticos en toda la tienda.
 */
export function useShipping() {
  const site = useSiteConfigStore()
  const cart = useCartStore()

  // Asegura que la config esté cargada (el store deduplica la consulta).
  site.fetchConfig()

  const freeShippingMin = computed(() => Number(site.shipping.free_shipping_min) || 695)
  const shippingFee = computed(() => Number(site.shipping.shipping_fee) || 99)

  const subtotal = computed(() => cart.totalPrice)

  const remainingForFreeShipping = computed(() => Math.max(0, freeShippingMin.value - subtotal.value))
  const freeShippingUnlocked = computed(() => subtotal.value >= freeShippingMin.value)
  const freeShippingProgress = computed(() => Math.min(100, (subtotal.value / freeShippingMin.value) * 100))
  const standardShippingCost = computed(() => (freeShippingUnlocked.value ? 0 : shippingFee.value))
  // Recoge cerca de ti cuesta lo mismo que el envío estándar.
  const pickupShippingCost = computed(() => standardShippingCost.value)

  return {
    freeShippingMin,
    shippingFee,
    subtotal,
    remainingForFreeShipping,
    freeShippingUnlocked,
    freeShippingProgress,
    standardShippingCost,
    pickupShippingCost,
  }
}
