/**
 * 📍 Contexto de envío del carrito (C.P. + cobertura PuntoPost).
 * ==============================================================
 * Compartido entre el drawer del carrito y el checkout mediante `useState`,
 * con respaldo en localStorage para sobrevivir recargas de página. Así, al
 * validar el C.P. en el carrito, el checkout se precarga con ese dato y con
 * el método de envío correspondiente preseleccionado.
 */

const STORAGE_KEY = 'pitaya-shipping-context'

interface ShippingContextState {
  postalCode: string
  /** null = no validado / sin C.P. · true = con cobertura · false = sin cobertura */
  hasPuntoPostCoverage: boolean | null
}

function loadPersisted(): ShippingContextState {
  if (import.meta.client) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        return {
          postalCode: String(parsed?.postalCode || ''),
          hasPuntoPostCoverage:
            parsed?.hasPuntoPostCoverage == null ? null : !!parsed.hasPuntoPostCoverage,
        }
      }
    } catch {
      /* ignorar datos corruptos */
    }
  }
  return { postalCode: '', hasPuntoPostCoverage: null }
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
  const hasPuntoPostCoverage = computed(() => state.value?.hasPuntoPostCoverage ?? null)

  function setContext(cp: string, coverage: boolean | null) {
    state.value = { postalCode: cp, hasPuntoPostCoverage: coverage }
    persist()
  }

  function clear() {
    state.value = { postalCode: '', hasPuntoPostCoverage: null }
    persist()
  }

  return { postalCode, hasPuntoPostCoverage, setContext, clear }
}
