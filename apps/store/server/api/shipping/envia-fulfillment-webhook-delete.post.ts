/**
 * POST /api/shipping/envia-fulfillment-webhook-delete
 * ---------------------------------------------------
 * Webhook de Envía Fulfillment: onOrderDelete (orden borrada/cancelada en el almacén).
 *
 * Marca la orden local como `fulfillment_status = 'cancelled'` y anota el
 * evento en `admin_notes`. No toca `orders.status`/`payment_status`: la orden
 * de ecommerce puede seguir pagada y la decisión de cancelarla es del admin.
 *
 * URL registrada en Envía (Configuración → Webhooks):
 *   https://www.pitayalab.com.mx/api/shipping/envia-fulfillment-webhook-delete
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

  console.log('[envia-fulfillment-webhook:onOrderDelete] payload:', JSON.stringify(body))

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

    // Resolver la orden local: por order_number (orderIdentifier) o por el id de Envía.
    let order: any = null
    if (orderNumber) {
      const { data } = await supabase
        .from('orders')
        .select('id, order_number, fulfillment_status, admin_notes')
        .eq('order_number', orderNumber)
        .maybeSingle()
      order = data
    }
    if (!order && enviaOrderId) {
      const { data } = await supabase
        .from('orders')
        .select('id, order_number, fulfillment_status, admin_notes')
        .eq('envia_fulfillment_order_id', enviaOrderId)
        .maybeSingle()
      order = data
    }

    if (!order) {
      console.log(
        `[onOrderDelete] orden no encontrada (orderIdentifier=${orderNumber || 'n/d'} enviaOrderId=${enviaOrderId || 'n/d'})`,
      )
      continue
    }

    if (order.fulfillment_status === 'cancelled') {
      console.log(`[onOrderDelete] ${order.order_number} ya está cancelada, omitido`)
      continue
    }

    const note = 'Envía Fulfillment: orden eliminada/cancelada en Envía'
    await supabase
      .from('orders')
      .update({
        fulfillment_status: 'cancelled',
        admin_notes: order.admin_notes ? `${order.admin_notes}\n${note}` : note,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id)

    console.log(`[onOrderDelete] ${order.order_number} → cancelled`)
    updated++
  }

  return { received: true, updated }
})
