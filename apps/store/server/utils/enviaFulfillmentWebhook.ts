// Utilidades compartidas para los webhooks de órdenes de Envía Fulfillment
// (onOrderUpdate / onOrderDelete).
//
// Estrategia defensiva (igual que el webhook de inventario): el contrato exacto
// del payload aún no se confirma, así que soportamos varias envolturas y nombres
// de campo, y SIEMPRE logueamos el payload crudo en el endpoint para afinar el
// mapeo cuando llegue el primer evento real.

function unwrapSingle(obj: any, depth = 0): any {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || depth > 4) return obj
  for (const key of ['order', 'orderData', 'data', 'payload']) {
    const v = obj[key]
    if (v && typeof v === 'object' && !Array.isArray(v) && v !== obj) {
      return unwrapSingle(v, depth + 1)
    }
  }
  return obj
}

// Normaliza el body a una lista de eventos de orden (soporta objeto, array y
// envolturas tipo { data: {...} }, { order: {...} }, { orders: [...] }).
export function normalizeEnviaOrderEvents(body: any): any[] {
  if (Array.isArray(body)) return body.map((i) => unwrapSingle(i)).filter(Boolean)
  if (!body || typeof body !== 'object') return []

  for (const key of ['orders', 'items']) {
    if (Array.isArray(body[key])) return body[key].map((i: any) => unwrapSingle(i)).filter(Boolean)
  }

  // { data: { orders: [...] } } o { data: { order: {...} } }
  const data = body.data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    for (const key of ['orders', 'items']) {
      if (Array.isArray(data[key])) return data[key].map((i: any) => unwrapSingle(i)).filter(Boolean)
    }
  }

  return [unwrapSingle(body)].filter(Boolean)
}

// Identificador LOCAL de la orden (nuestro `order_number` PIT-XXXX) con el que
// se creó en Envía (`orderIdentifier`).
export function extractLocalOrderNumber(item: any): string | null {
  const v =
    item?.orderIdentifier ||
    item?.order_identifier ||
    item?.clientOrderId ||
    item?.externalOrderId ||
    item?.reference ||
    item?.orderNumber ||
    item?.order_number
  return v != null && v !== '' ? String(v) : null
}

// Id interno de Envía (orderId), para guardarlo/emparejar contra
// `orders.envia_fulfillment_order_id`.
export function extractEnviaOrderId(item: any): string | null {
  const v = item?.orderId || item?.order_id || item?.id || item?.identifier
  return v != null && v !== '' ? String(v) : null
}

// Estado crudo de la orden tal como lo manda Envía.
export function extractRawOrderStatus(item: any): string | null {
  const v =
    item?.status ||
    item?.orderStatus ||
    item?.order_status ||
    item?.fulfillmentStatus ||
    item?.fulfillment_status ||
    item?.state ||
    item?.orderState ||
    item?.ecommerceStatus ||
    item?.ecommerce_status
  return v != null && v !== '' ? String(v) : null
}

// Datos de rastreo (paquetería) si vienen en el payload.
export function extractTracking(item: any): { carrier: string | null; trackingNumber: string | null } {
  const carrier =
    item?.carrier || item?.carrierName || item?.carrier_name || item?.courier || item?.courierName || item?.shippingCarrier
  const trackingNumber =
    item?.trackingNumber ||
    item?.tracking_number ||
    item?.tracking ||
    item?.guide ||
    item?.guideNumber ||
    item?.shippingLabel ||
    item?.labelNumber
  return {
    carrier: carrier != null && carrier !== '' ? String(carrier) : null,
    trackingNumber: trackingNumber != null && trackingNumber !== '' ? String(trackingNumber) : null,
  }
}

// Mapea el estado crudo de Envía a nuestro `fulfillment_status` canónico.
// Los estados desconocidos se guardan tal cual (en minúsculas) para no perder
// información, y quedan registrados en el log.
export function mapEnviaFulfillmentStatus(raw: string | null): string | null {
  if (!raw) return null
  const s = raw.toLowerCase().trim()
  if (/cancel|cancelled|canceled|anulad|rechazad|rejected/.test(s)) return 'cancelled'
  if (/delivered|entregad|completed|completad/.test(s)) return 'delivered'
  if (/shipped|enviad|despachad|in[._ -]?transit|transit/.test(s)) return 'shipped'
  if (/packed|empaquetad|embalad/.test(s)) return 'packed'
  if (/picked|recolectad|surtid|\bpick\b/.test(s)) return 'picked'
  if (/created|cread|new|pending|pendiente|received|recibid|paid|confirm/.test(s)) return 'created'
  return s
}
