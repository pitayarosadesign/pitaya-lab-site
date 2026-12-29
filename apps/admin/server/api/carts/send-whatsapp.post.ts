import { createClient } from '@supabase/supabase-js'
import {
  buildAbandonedCartMessage,
  buildWaMeUrl,
  sendWhatsAppTemplate,
} from '../../utils/whatsapp'

// 💬 Envía el recordatorio de carrito abandonado por WhatsApp.
// - Si la WhatsApp Cloud API está configurada (WHATSAPP_API_TOKEN +
//   WHATSAPP_PHONE_NUMBER_ID) envía la plantilla automáticamente.
// - Siempre devuelve `waMeUrl` para el fallback manual (click-to-chat).
// Body: { id }
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const id = String(body?.id || '').trim()

  if (!id) {
    throw createError({ statusCode: 400, message: 'Falta el id del carrito' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data: cart, error } = await supabaseAdmin
    .from('abandoned_carts')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error('Error leyendo carrito abandonado:', error.message)
    throw createError({ statusCode: 500, message: error.message })
  }
  if (!cart) {
    throw createError({ statusCode: 404, message: 'Carrito no encontrado' })
  }

  const phone = String(cart.customer_phone || '').trim()
  if (!phone) {
    throw createError({ statusCode: 400, message: 'El carrito no tiene teléfono del cliente' })
  }

  const siteUrl = String(config.public.storeUrl || 'https://www.pitayalab.com.mx').replace(/\/+$/, '')
  const recoverUrl = `${siteUrl}/recover/${cart.recover_token}`
  const message = buildAbandonedCartMessage(cart, recoverUrl)

  const templateName = String(config.whatsappTemplateName || 'abandoned_cart_recovery')
  const result = await sendWhatsAppTemplate(config, phone, templateName, recoverUrl)

  // Marcar como contactado solo si el envío automático realmente salió.
  if (result.sent) {
    await supabaseAdmin
      .from('abandoned_carts')
      .update({
        status: 'contacted',
        contacted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
  }

  return {
    sent: !!result.sent,
    messageId: result.messageId || null,
    error: result.error || null,
    waMeUrl: buildWaMeUrl(phone, message),
    phone,
  }
})
