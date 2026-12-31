/**
 * 🎁 Estado compartido del pop-up de bienvenida (10% primer pedido).
 * ==================================================================
 * Permite abrir el pop-up desde cualquier componente (por ejemplo el CTA
 * "Obtén tu cupón" de la cinta promocional) sin duplicar su lógica. El
 * estado de "visto" (localStorage) y el auto-apertura viven aquí para que
 * abrir manualmente también marque como visto y no se reabra a los 4 s.
 */

const SEEN_KEY = 'pitaya-promo-seen'
const DAYS = 7

export function usePromoPopup() {
  const visible = useState<boolean>('promo-popup-visible', () => false)

  // Debe mostrarse si nunca se vio o si pasaron más de 7 días desde la última vez.
  function shouldShow(): boolean {
    if (!import.meta.client) return false
    try {
      const seen = localStorage.getItem(SEEN_KEY)
      if (!seen) return true
      const then = Number(seen) || 0
      return Date.now() - then > DAYS * 24 * 60 * 60 * 1000
    } catch {
      return true
    }
  }

  function markSeen() {
    if (!import.meta.client) return
    try {
      localStorage.setItem(SEEN_KEY, String(Date.now()))
    } catch {
      // localStorage no disponible: no pasa nada.
    }
  }

  function openPromoPopup() {
    visible.value = true
    markSeen()
  }

  function closePromoPopup() {
    visible.value = false
  }

  return { visible, shouldShow, markSeen, openPromoPopup, closePromoPopup }
}
