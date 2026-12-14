import { createClient } from '@supabase/supabase-js'
import { getAbandonedCartTemplates } from '../../utils/abandonedCartTemplates'

// ✉️ Envía un correo de carrito abandonado a un cliente concreto desde el panel.
// Body: { id, templateKey: 'reminder'|'incentive', subject?, body? }
// Renderiza la plantilla con los datos del carrito, la envía por el store
// (donde vive Resend) y marca el carrito como contactado.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const id = String(body?.id || '').trim()
  const templateKey = body?.templateKey === 'incentive' ? 'incentive' : 'reminder'

  if (!id) {
    throw createError({ statusCode: 400, message: 'Falta el id del carrito' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data: cart, error: cartErr } = await supabaseAdmin
    .from('abandoned_carts')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (cartErr) {
    console.error('Error leyendo carrito abandonado:', cartErr.message)
    throw createError({ statusCode: 500, message: cartErr.message })
  }
  if (!cart) {
    throw createError({ statusCode: 404, message: 'Carrito no encontrado' })
  }

  const email = String(cart.customer_email || '').trim()
  if (!email) {
    throw createError({ statusCode: 400, message: 'El carrito no tiene correo del cliente' })
  }

  const templates = await getAbandonedCartTemplates(supabaseAdmin)
  const template = templates[templateKey]

  const name = String(cart.customer_name || '').trim() || 'cliente'
  const token = String(cart.recover_token || '')
  const siteUrl = (config.public.storeUrl || 'https://www.pitayalab.com.mx').replace(/\/+$/, '')

  const replace = (text: string) =>
    String(text || '')
      .split('[Nombre]').join(name)
      .split('[TOKEN]').join(token)

  const subject = replace(String(body?.subject || '').trim() || template.subject)
  const bodyText = replace(String(body?.body || '').trim() || template.body)
  const preheader = replace(template.preview || '')

  const html = renderBody(bodyText, cart, token)

  // Enviar por el store (Resend vive ahí), sin CORS desde el servidor admin.
  let sendResult: any = null
  try {
    const res = await fetch(`${siteUrl}/api/admin/send-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-api-token': config.adminApiToken,
      },
      body: JSON.stringify({ to: email, subject, html, preheader }),
    })
    sendResult = await res.json()
    // Nitro serializa los errores HTTP como { error: true, message: '...' }
    // (el `error` es un flag booleano), mientras que un error de negocio del
    // store llega como { error: 'mensaje', sent: false }. Extraemos el mensaje
    // real de cualquiera de las dos formas.
    const errorMessage = (
      (typeof sendResult?.error === 'string' && sendResult.error) ||
      sendResult?.message ||
      null
    )
    if (!res.ok || errorMessage || sendResult?.sent === false) {
      throw createError({
        statusCode: res.status || 500,
        message: errorMessage || 'Error enviando el correo',
      })
    }
  } catch (e: any) {
    if (e?.statusCode) throw e
    console.error('Error enviando correo de carrito abandonado:', e)
    throw createError({ statusCode: 500, message: e?.message || 'Error enviando el correo' })
  }

  // Marcar como contactado.
  await supabaseAdmin
    .from('abandoned_carts')
    .update({
      status: 'contacted',
      contacted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  return { sent: true, email }
})

function escapeHtml(s: string) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// Convierte texto plano (con saltos de línea) en párrafos HTML escapados.
function textToHtml(text: string) {
  return text
    .split(/\r?\n/)
    .map(line =>
      line.trim()
        ? `<p style="margin:0 0 14px;">${escapeHtml(line)}</p>`
        : '<div style="height:10px;"></div>'
    )
    .join('')
}

// Lista de productos del carrito como <ul> con nombre, cantidad y precio.
function productListHtml(cart: any) {
  const items = Array.isArray(cart.items) ? cart.items : []
  if (!items.length) return ''

  const rows = items.map((i: any) => {
    const qty = Number(i.quantity) || 1
    const label = escapeHtml(i.baseName || String(i.name || '').split(' - ')[0] || 'Producto')
    const price = Number(i.price) || 0
    const priceLabel = `$${(price / 100).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
    return `<li style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:15px;color:#584236;line-height:1.5;">
      <strong>${label}</strong>${qty > 1 ? ` × ${qty}` : ''} — ${priceLabel}
    </li>`
  })

  return `<ul style="margin:0 0 14px;padding-left:20px;">${rows.join('')}</ul>`
}

function renderBody(bodyText: string, cart: any, token: string) {
  const productsHtml = productListHtml(cart)
  const parts = String(bodyText || '').split('[Lista de productos del carrito]')
  let html = parts.map(textToHtml).join(productsHtml)

  // Convertir el enlace de recuperación en un botón.
  if (token) {
    const recoverPattern = new RegExp(`https://[^\\s<"']*/recover/${token}[^\\s<"']*`, 'g')
    html = html.replace(recoverPattern, (url: string) =>
      `<a href="${url}" target="_blank" rel="noopener" style="display:inline-block;margin:6px 0;background:#166534;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:14px;padding:12px 24px;border-radius:999px;">👉 Retomar mi carrito</a>`
    )
  }

  return html
}
