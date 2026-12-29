// 📧 Plantillas de correo de carrito abandonado (recordatorio + empujón final).
// Viven en `site_config` (clave `abandoned_cart_emails`); si no se han
// personalizado desde el panel admin, se usan estos defaults.
// NOTA: duplicado intencional del archivo homónimo en apps/admin — el store
// envía los correos del cron y no puede importar código de la otra app.

export const DEFAULT_TEMPLATES = {
  reminder: {
    name: 'Recordatorio (2 horas · sin descuento)',
    subject: 'Tus aromas de PITAYA LAB siguen apartados ✨',
    preview: 'Asegura tu entrega antes de Navidad pidiendo a más tardar el 18 de diciembre.',
    body: `Hola [Nombre],

Guardamos los productos que dejaste en tu carrito para que puedas retomar tu compra en un clic cuando estés listo:

[Lista de productos del carrito]

Recuerda que en tu pedido cuentas con:

Recolección gratis en punto cercano desde $399 MXN.

Envío a domicilio gratis desde $695 MXN.

Pago seguro con tarjeta, Apple Pay, Google Pay o Meses Sin Intereses.

⏳ Importante: Para asegurar que tus productos lleguen antes de Navidad, confirma tu pedido a más tardar el 18 de diciembre.

👉 Retomar mi carrito aquí: https://www.pitayalab.com.mx/recover/[TOKEN]

Si tienes alguna duda con tu envío o aromas, respóndenos directamente a este correo o escríbenos por WhatsApp y con gusto te ayudamos.

Un abrazo,

Equipo PITAYA LAB`,
  },
  incentive: {
    name: 'Empujón final (24 horas · 10% descuento)',
    subject: 'Un 10% de regalo para completar tu pedido en PITAYA LAB 🎁',
    preview: 'Aprovecha tu cupón VUELVE10 hoy antes de que se agote el corte navideño.',
    body: `Hola [Nombre],

Sabemos que en diciembre los días vuelan, así que queremos darte un detalle especial para que no te quedes sin tus favoritos de PITAYA LAB.

Usa el código VUELVE10 y obtén 10% de descuento adicional en los artículos de tu carrito (además de mantener tus beneficios de envío):

👉 Aplicar mi 10% y finalizar compra: https://www.pitayalab.com.mx/recover/[TOKEN]?coupon=VUELVE10

Tu selección sigue lista, pero nuestro inventario navideño se mueve rápido y el corte de envíos para entrega antes de Navidad cierra el 18 de diciembre.

Te esperamos en la tienda,

Equipo PITAYA LAB`,
  },
}

export type AbandonedCartTemplate = {
  name: string
  subject: string
  preview: string
  body: string
}

// Lee las plantillas desde site_config y aplica las de defecto por clave.
export async function getAbandonedCartTemplates(
  supabaseAdmin: any
): Promise<Record<'reminder' | 'incentive', AbandonedCartTemplate>> {
  const { data, error } = await supabaseAdmin
    .from('site_config')
    .select('value')
    .eq('key', 'abandoned_cart_emails')
    .maybeSingle()

  if (error) throw error

  const value = data?.value || {}
  return {
    reminder: value?.reminder || DEFAULT_TEMPLATES.reminder,
    incentive: value?.incentive || DEFAULT_TEMPLATES.incentive,
  }
}

// ---- Render de HTML (misma lógica que apps/admin send.post.ts) ----

export function escapeHtml(s: string) {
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

export function renderBody(bodyText: string, cart: any, token: string) {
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
