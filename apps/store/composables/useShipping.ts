/**
 * 🚚 PITAYA LAB — Envíos (fuente única de verdad)
 * ===============================================
 * Expone las reglas de envío de `site_config.shipping` (cargadas por el
 * `useSiteConfigStore`) junto con los cálculos derivados (progreso hacia el
 * envío gratis, "te faltan $X", costo estándar y mínimo de recogida en sucursal).
 *
 * Carrito, checkout y ficha de producto DEBEN usar estos mismos valores para
 * que el mensaje y el cálculo sean idénticos en toda la tienda.
 */
export function useShipping() {
  const site = useSiteConfigStore()
  const cart = useCartStore()

  // Asegura que la config esté cargada (el store deduplica la consulta).
  site.fetchConfig()

  const freeShippingMin = computed(() => Number(site.shipping.free_shipping_min) || 699)
  const shippingFee = computed(() => Number(site.shipping.shipping_fee) || 99)
  const pointPostFreeMin = computed(() => Number(site.shipping.point_post_free_min) || 299)
  const pointPostPrice = computed(() => Number(site.shipping.point_post_price) || 65)

  const subtotal = computed(() => cart.totalPrice)

  const remainingForFreeShipping = computed(() => Math.max(0, freeShippingMin.value - subtotal.value))
  const freeShippingUnlocked = computed(() => subtotal.value >= freeShippingMin.value)
  const freeShippingProgress = computed(() => Math.min(100, (subtotal.value / freeShippingMin.value) * 100))
  const standardShippingCost = computed(() => (freeShippingUnlocked.value ? 0 : shippingFee.value))
  const pointPostFreeUnlocked = computed(() => subtotal.value >= pointPostFreeMin.value)

  return {
    freeShippingMin,
    shippingFee,
    pointPostFreeMin,
    pointPostPrice,
    subtotal,
    remainingForFreeShipping,
    freeShippingUnlocked,
    freeShippingProgress,
    standardShippingCost,
    pointPostFreeUnlocked,
  }
}
