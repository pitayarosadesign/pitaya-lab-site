/**
 * 📍 Contexto de envío del carrito (C.P. + cobertura "Recoge cerca de ti").
 * ==========================================================================
 * Compartido entre el drawer del carrito y el checkout mediante `useState`,
 * con respaldo en localStorage para sobrevivir recargas de página. Así, al
 * validar el C.P. en el carrito, el checkout se precarga con ese dato y con
 * el método de envío correspondiente preseleccionado.
 */

const STORAGE_KEY = 'pitaya-shipping-context'

interface ShippingContextState {
  postalCode: string
  /** null = no validado / sin C.P. · true = con cobertura · false = sin cobertura */
  hasPickupCoverage: boolean | null
}

function loadPersisted(): ShippingContextState {
  if (import.meta.client) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        // Mantiene compatibilidad con el valor guardado con el nombre anterior.
        const coverage = parsed?.hasPickupCoverage ?? parsed?.hasPuntoPostCoverage
        return {
          postalCode: String(parsed?.postalCode || ''),
          hasPickupCoverage: coverage == null ? null : !!coverage,
        }
      }
    } catch {
      /* ignorar datos corruptos */
    }
  }
  return { postalCode: '', hasPickupCoverage: null }
}

export function useShippingContext() {
  const state = useState<ShippingContextState>('shipping-context', loadPersisted)

  function persist() {
    if (import.meta.client) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
      } catch {
        /* localStorage no disponible */
      }
    }
  }

  const postalCode = computed(() => state.value?.postalCode || '')
  const hasPickupCoverage = computed(() => state.value?.hasPickupCoverage ?? null)

  function setContext(cp: string, coverage: boolean | null) {
    state.value = { postalCode: cp, hasPickupCoverage: coverage }
    persist()
  }

  function clear() {
    state.value = { postalCode: '', hasPickupCoverage: null }
    persist()
  }

  return { postalCode, hasPickupCoverage, setContext, clear }
}
