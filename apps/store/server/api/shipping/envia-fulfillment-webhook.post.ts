/**
 * POST /api/shipping/envia-fulfillment-webhook
 * ---------------------------------------------------
 * Webhook de Envía Fulfillment: onOrderUpdate (cambios de estado de la orden).
 *
 * Actualiza `orders.fulfillment_status` según el estado que reporta Envía y,
 * si el payload trae datos de rastreo, los anota en `admin_notes`.
 *
 * URL registrada en Envía (Configuración → Webhooks):
 *   https://www.pitayalab.com.mx/api/shipping/envia-fulfillment-webhook
 */
import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  let body: any = null
  try {
    body = await readBody(event)
  } catch {
    body = null
  }

  // Registramos el payload crudo para afinar el contrato exacto de Envía.
  console.log('[envia-fulfillment-webhook:onOrderUpdate] payload:', JSON.stringify(body))

  if (!body || typeof body !== 'object') {
    return { received: true, reason: 'empty_body' }
  }

  const supabase = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  let updated = 0
  for (const item of normalizeEnviaOrderEvents(body)) {
    const orderNumber = extractLocalOrderNumber(item)
    const enviaOrderId = extractEnviaOrderId(item)
    const rawStatus = extractRawOrderStatus(item)
    const tracking = extractTracking(item)

    if (!rawStatus) {
      console.log('[onOrderUpdate] evento sin estado, ignorado:', JSON.stringify(item))
      continue
    }

    // Resolver la orden local: por order_number (orderIdentifier) o por el id de Envía.
    let order: any = null
    if (orderNumber) {
      const { data } = await supabase
        .from('orders')
        .select('id, order_number, fulfillment_status, envia_fulfillment_order_id, admin_notes')
        .eq('order_number', orderNumber)
        .maybeSingle()
      order = data
    }
    if (!order && enviaOrderId) {
      const { data } = await supabase
        .from('orders')
        .select('id, order_number, fulfillment_status, envia_fulfillment_order_id, admin_notes')
        .eq('envia_fulfillment_order_id', enviaOrderId)
        .maybeSingle()
      order = data
    }

    if (!order) {
      console.log(
        `[onOrderUpdate] orden no encontrada (orderIdentifier=${orderNumber || 'n/d'} enviaOrderId=${enviaOrderId || 'n/d'})`,
      )
      continue
    }

    const mapped = mapEnviaFulfillmentStatus(rawStatus)
    const hasTracking = !!tracking.trackingNumber

    // Sin cambios reales → no tocamos (evita duplicar notas en reintentos).
    if (order.fulfillment_status === mapped && !hasTracking) {
      console.log(`[onOrderUpdate] ${order.order_number} ya está en ${mapped}, omitido`)
      continue
    }

    const updates: any = {
      fulfillment_status: mapped,
      updated_at: new Date().toISOString(),
    }

    // Guardar el id de Envía si aún no lo teníamos (facilita futuros emparejamientos).
    if (!order.envia_fulfillment_order_id && enviaOrderId && /^\d+$/.test(enviaOrderId)) {
      updates.envia_fulfillment_order_id = Number(enviaOrderId)
    }

    const parts: string[] = []
    if (order.fulfillment_status !== mapped) {
      parts.push(`estado ${mapped} (${rawStatus})`)
    }
    if (hasTracking && !order.admin_notes?.includes(tracking.trackingNumber)) {
      parts.push(`Guía: ${tracking.carrier ? tracking.carrier + ' ' : ''}${tracking.trackingNumber}`)
    }

    if (parts.length) {
      const note = `Envía Fulfillment: ${parts.join(' · ')}`
      updates.admin_notes = order.admin_notes ? `${order.admin_notes}\n${note}` : note
    }

    await supabase.from('orders').update(updates).eq('id', order.id)

    console.log(`[onOrderUpdate] ${order.order_number} → ${mapped}${parts.length ? ' (' + parts.join(' · ') + ')' : ''}`)
    updated++
  }

  return { received: true, updated }
})
