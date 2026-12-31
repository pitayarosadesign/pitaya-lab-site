/**
 * 🛒 PITAYA LAB - Carrito de Compras
 * ==================================
 * Store de Pinia para manejar el carrito de compras
 * Persistencia en localStorage
 */

import { trackFbEvent } from '~/composables/useFbPixel'

export interface CartItem {
  id: string
  slug: string
  /** SKU del producto (id del catálogo de Meta cuando existe) */
  sku?: string | null
  name: string
  subtitle?: string
  price: number
  image: string | null
  variant?: {
    id: string
    name: string
  } | null
  quantity: number
  /** true = sobre pedido (sin stock, se prepara en taller) */
  backorder?: boolean
  /** meta opcional de preparación / envío para estimados por ítem */
  prepDaysMin?: number
  prepDaysMax?: number
  /** Dimensiones y peso de envío (para cotizar con Envía.com) */
  weightKg?: number
  lengthCm?: number
  widthCm?: number
  heightCm?: number
  /** Cantidad mínima de compra del producto (default 1) */
  minOrderQuantity?: number
  /** Stock disponible para este SKU/variante (null/undefined = sin límite) */
  stock?: number | null
  /** Datos de personalización capturados en la PDP */
  personalization?: any
}

export interface CartState {
  items: CartItem[]
  isOpen: boolean
  /** Nota general del pedido (opcional, aplica a toda la compra) */
  orderNote: string
}

// Helper para cargar del localStorage
function loadCart(): CartItem[] {
  if (import.meta.client) {
    try {
      const saved = localStorage.getItem('pitaya-cart')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  }
  return []
}

// Helper para guardar en localStorage
function saveCart(items: CartItem[]) {
  if (import.meta.client) {
    try {
      localStorage.setItem('pitaya-cart', JSON.stringify(items))
    } catch (e) {
      console.warn('Error guardando carrito:', e)
    }
  }
}

// Helper para cargar/guardar la nota del pedido
function loadOrderNote(): string {
  if (import.meta.client) {
    try {
      return localStorage.getItem('pitaya-cart-note') || ''
    } catch {
      return ''
    }
  }
  return ''
}

function saveOrderNote(note: string) {
  if (import.meta.client) {
    try {
      localStorage.setItem('pitaya-cart-note', note || '')
    } catch (e) {
      console.warn('Error guardando nota del pedido:', e)
    }
  }
}

// Helper para cargar/guardar/regenerar el token de sesión del carrito.
// Identifica la fila de `abandoned_carts` del navegador para el upsert
// compartido entre /api/checkout/capture y /api/checkout/create.
const CLIENT_TOKEN_KEY = 'pitaya-cart-token'

function generateClientToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback sin crypto.randomUUID (navegadores viejos): UUID v4.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function loadClientToken(): string | null {
  if (import.meta.client) {
    try {
      return localStorage.getItem(CLIENT_TOKEN_KEY)
    } catch {
      return null
    }
  }
  return null
}

function saveClientToken(token: string) {
  if (import.meta.client) {
    try {
      localStorage.setItem(CLIENT_TOKEN_KEY, token)
    } catch (e) {
      console.warn('Error guardando token de carrito:', e)
    }
  }
}

export function ensureClientToken(): string {
  const existing = loadClientToken()
  if (existing) return existing
  const token = generateClientToken()
  saveClientToken(token)
  return token
}

export const useCartStore = defineStore('cart', {
  state: (): CartState => ({
    items: [],
    isOpen: false,
    orderNote: '',
  }),

  getters: {
    totalItems: (state) => state.items.reduce((sum, item) => sum + item.quantity, 0),

    totalPrice: (state) => state.items.reduce((sum, item) => sum + item.price * item.quantity, 0),

    formattedTotal: (state) => {
      return state.items
        .reduce((sum, item) => sum + item.price * item.quantity, 0)
        .toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },

    hasItems: (state) => state.items.length > 0,

    itemCount: (state) => state.items.length,

    // Precio unitario efectivo del ítem
    unitPrice: () => (item: CartItem) => item.price,

    // Unidades ya en carrito para un SKU/variante concreto
    quantityInCart: (state) => (itemId: string, variantId?: string | null) =>
      state.items
        .filter(i => i.id === itemId && (i.variant?.id ?? null) === (variantId ?? null))
        .reduce((sum, i) => sum + i.quantity, 0),
  },

  actions: {
    init() {
      this.items = loadCart()
      this.orderNote = loadOrderNote()
      ensureClientToken()
    },

    setOrderNote(note: string) {
      this.orderNote = note || ''
      saveOrderNote(this.orderNote)
    },

    addItem(item: CartItem) {
      const existing = this.items.find(
        i => i.id === item.id && i.variant?.id === item.variant?.id
      )

      const stock = item.stock != null ? Number(item.stock) : null
      const maxQty = stock != null && stock > 0 ? stock : Infinity

      if (existing) {
        existing.quantity = Math.min(existing.quantity + item.quantity, maxQty)
        if (stock != null) existing.stock = stock
      } else {
        const pushed = { ...item }
        pushed.quantity = Math.min(pushed.quantity, maxQty)
        this.items.push(pushed)
      }

      saveCart(this.items)
      // 🛒 El carrito ya no abre drawer: la página unificada (/checkout) es el
      // único punto de acceso al carrito y al pago. El toast "Ver carrito"
      // navega directo a esa vista, sin interrumpir al cliente que sigue
      // agregando productos.

      // 📊 Facebook Pixel - AddToCart (content_ids = id del catálogo de Meta)
      trackFbEvent('AddToCart', {
        content_ids: [item.sku || item.id],
        content_name: item.name,
        content_type: 'product',
        value: Math.round(item.price * item.quantity * 100) / 100,
        currency: 'MXN',
      })

      // 📈 Google Ads - conversión "Google Shopping App Add To Cart".
      // Valor = precio de la variante × cantidad agregada (no un valor fijo).
      try {
        const gtag = (window as any).gtag
        if (typeof gtag === 'function') {
          gtag('event', 'conversion', {
            send_to: 'AW-16871775485/pVuHCK3A2KEaEP25i-0-',
            value: Math.round(item.price * item.quantity * 100) / 100,
            currency: 'MXN',
          })
        }
      } catch (e) {
        console.warn('Google Ads AddToCart conversion error:', e)
      }
    },

    removeItem(itemId: string, variantId?: string) {
      this.items = this.items.filter(
        i => !(i.id === itemId && i.variant?.id === variantId)
      )
      saveCart(this.items)
    },

    updateQuantity(itemId: string, quantity: number, variantId?: string) {
      const item = this.items.find(
        i => i.id === itemId && i.variant?.id === variantId
      )
      if (item) {
        const min = item.minOrderQuantity || 1
        const stock = item.stock != null ? Number(item.stock) : null
        const max = stock != null && stock > 0 ? stock : Infinity
        item.quantity = Math.min(Math.max(min, quantity), max)
        saveCart(this.items)
      }
    },

    clearCart() {
      this.items = []
      this.orderNote = ''
      saveCart(this.items)
      saveOrderNote('')
      // 🔁 Regenerar el token del carrito: el token de la compra que acaba de
      // terminar no debe poder "resetear" su fila ya convertida en una futura
      // compra (respaldo al candado server-side de upsertAbandonedCart).
      saveClientToken(generateClientToken())
    },

    // Recuperar un carrito abandonado (ej. enlace de recuperación del panel)
    restore(items: CartItem[]) {
      this.items = items
      saveCart(this.items)
    },

    toggleCart() {
      this.isOpen = !this.isOpen
    },

    openCart() {
      this.isOpen = true
    },

    closeCart() {
      this.isOpen = false
    },

    // Obtener items agrupados para el checkout
    getCheckoutItems() {
      return this.items.map(item => ({
        id: item.id,
        variantId: item.variant?.id || null,
        slug: item.slug,
        sku: item.sku ?? null,
        baseName: item.name,
        variantName: item.variant?.name ?? null,
        stock: item.stock ?? null,
        backorder: !!item.backorder,
        price: Math.round(item.price * 100), // Stripe usa centavos
        quantity: item.quantity,
        name: `${item.name}${item.variant ? ' - ' + item.variant.name : ''}`,
        description: item.subtitle || '',
        image: item.image || undefined,
        weightKg: item.weightKg,
        lengthCm: item.lengthCm,
        widthCm: item.widthCm,
        heightCm: item.heightCm,
        minOrderQuantity: item.minOrderQuantity ?? 1,
      }))
    },
  },
})
