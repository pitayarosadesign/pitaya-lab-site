import { createClient } from '@supabase/supabase-js'
import {
  sendWhatsAppText,
  sendWhatsAppInteractive,
  verifyWhatsAppSignature,
} from '../../utils/whatsapp'

// 💬 Webhook de WhatsApp (Cloud API): responde a mensajes entrantes con botones
// interactivos dentro de la ventana de 24h (sin plantillas aprobadas).
// Registrado en Meta con el campo `messages` + verify token (WHATSAPP_VERIFY_TOKEN).
// Recomendado: configurar WHATSAPP_APP_SECRET para verificar la firma.

const STORE_URL = 'https://www.pitayalab.com.mx'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const raw = (await readRawBody(event, 'utf8').catch(() => '')) || ''
  const sigHeader = getHeader(event, 'x-hub-signature-256') || ''

  const appSecret = String(config.whatsappAppSecret || '')
  if (appSecret) {
    if (!verifyWhatsAppSignature(appSecret, raw, sigHeader)) {
      throw createError({ statusCode: 401, message: 'Firma inválida' })
    }
  } else {
    console.warn(
      'WHATSAPP_APP_SECRET no configurado: webhook sin verificar firma (agrégalo en Vercel).'
    )
  }

  let payload: any = {}
  try {
    payload = JSON.parse(raw)
  } catch {
    return { received: false }
  }

  const businessNumberId = String(config.whatsappPhoneNumberId || '')

  const entries = Array.isArray(payload?.entry) ? payload.entry : []
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : []
    for (const change of changes) {
      const value = change?.value || {}
      const messages = Array.isArray(value?.messages) ? value.messages : []
      for (const message of messages) {
        // Ignorar el eco de nuestros propios mensajes salientes.
        if (businessNumberId && String(message?.from || '') === businessNumberId) continue
        console.log(
          '[whatsapp-webhook] entrante:',
          JSON.stringify({
            from: message?.from,
            type: message?.type,
            text: message?.text?.body,
            button: message?.interactive?.button_reply?.id,
          })
        )
        try {
          await handleIncomingMessage(config, message)
        } catch (e: any) {
          console.error('Error respondiendo mensaje de WhatsApp:', e?.message || e)
        }
      }
    }
  }

  // 200 siempre: si un envío falló ya quedó logueado; no queremos reintentos de Meta.
  return { received: true }
})

async function sendLogged(label: string, promise: Promise<{ sent: boolean; error?: string }>) {
  const res = await promise
  if (!res?.sent) {
    console.error(`[whatsapp-webhook] fallo envío (${label}):`, res?.error)
  }
  return res
}

async function handleIncomingMessage(config: any, message: any) {
  const to = String(message?.from || '').trim()
  if (!to) return

  const buttonId = message?.interactive?.button_reply?.id
  if (buttonId) {
    await handleButtonReply(config, to, String(buttonId))
    return
  }

  const text = String(message?.text?.body || '').trim()
  if (text) {
    const orderNumber = extractOrderNumber(text)
    if (orderNumber) {
      await sendOrderStatus(config, to, orderNumber)
      return
    }
  }

  await sendWelcomeMenu(config, to)
}

async function handleButtonReply(config: any, to: string, id: string) {
  if (id === 'track_order') {
    await sendLogged(
      'track_order',
      sendWhatsAppText(
        config,
        to,
        '📦 Para rastrear tu pedido, envíame tu número de pedido (por ejemplo PIT-1234) y te digo el estatus.'
      )
    )
  } else if (id === 'faq') {
    await sendLogged('faq', sendWhatsAppText(config, to, FAQ_TEXT))
  } else if (id === 'catalog') {
    await sendLogged(
      'catalog',
      sendWhatsAppText(
        config,
        to,
        `🛍️ Conoce nuestra colección de fragancias aquí: ${STORE_URL}/catalog`
      )
    )
  } else {
    await sendWelcomeMenu(config, to)
  }
}

async function sendWelcomeMenu(config: any, to: string) {
  await sendLogged(
    'welcome_menu',
    sendWhatsAppInteractive(
      config,
      to,
      '¡Hola! 👋 Bienvenido a PITAYA LAB. ¿En qué podemos ayudarte?',
      [
        { id: 'track_order', title: '📦 Rastrear pedido' },
        { id: 'faq', title: '❓ Dudas frecuentes' },
        { id: 'catalog', title: '🛍️ Ver catálogo' },
      ]
    )
  )
}

// "PIT-1234", "PIT1234", "pit 1234" o solo "123456" → PIT-1234
function extractOrderNumber(text: string): string | null {
  const t = String(text || '').trim().toUpperCase()
  const m = t.match(/PIT-?\s*(\d+)/)
  if (m) return `PIT-${m[1]}`
  const d = t.match(/(\d{4,})/)
  if (d) return `PIT-${d[1]}`
  return null
}

const STATUS_LABELS: Record<string, string> = {
  pending_fulfillment: 'confirmado y en preparación 🛠️',
  created: 'confirmado y en preparación 🛠️',
  picked: 'siendo surtido 📋',
  packed: 'empacado 📦',
  shipped: 'en camino 🚚 (revisa el enlace de seguimiento que te llegó por correo)',
  delivered: 'entregado ✅ ¡Gracias por tu compra!',
  cancelled: 'cancelado ❌. Si tienes dudas, escríbenos y lo revisamos.',
  error: 'con un problema en el envío ⚠️. Escríbenos y lo revisamos.',
}

async function sendOrderStatus(config: any, to: string, orderNumber: string) {
  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('order_number, fulfillment_status')
    .eq('order_number', orderNumber)
    .maybeSingle()

  if (error || !data) {
    await sendLogged(
      'order_not_found',
      sendWhatsAppText(
        config,
        to,
        `No encontré un pedido con el número ${orderNumber}. Verifica que esté bien escrito (ej. PIT-1234) o escríbenos tu correo para ayudarte.`
      )
    )
    return
  }

  const label = STATUS_LABELS[String(data.fulfillment_status || '')] || 'en proceso'
  await sendLogged(
    'order_status',
    sendWhatsAppText(config, to, `📦 Pedido ${data.order_number}: está ${label}.`)
  )
}

const FAQ_TEXT = [
  '❓ *Dudas frecuentes*',
  '',
  '📦 *Envíos*: gratis a domicilio desde $695 MXN y recolección gratis en punto cercano desde $399 MXN.',
  '',
  '⏱️ *Tiempos*: entregas en CDMX de 1 a 3 días hábiles.',
  '',
  '💳 *Pagos*: tarjeta, Apple Pay, Google Pay y Meses Sin Intereses.',
  '',
  '🔁 *Cambios o devoluciones*: envíanos tu número de pedido y lo revisamos.',
  '',
  '🕙 *Atención*: lunes a viernes, 10:00 a 18:00.',
].join('\n')
