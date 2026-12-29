// 💬 WhatsApp — helpers del flujo de carrito abandonado.
// - wa.me (click-to-chat) como fallback manual: funciona siempre, sin credenciales.
// - WhatsApp Cloud API (Graph) para envío automático con plantilla aprobada,
//   cuando estén configuradas WHATSAPP_API_TOKEN y WHATSAPP_PHONE_NUMBER_ID.

/** Normaliza un teléfono mexicano a E.164 (52 + 10 dígitos). */
export function normalizeWaPhone(phone: string): string | null {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 10) return `52${digits}`
  if (digits.length === 12 && digits.startsWith('52')) return digits
  return null
}

/** Enlace click-to-chat con mensaje precargado. */
export function buildWaMeUrl(phone: string, text: string): string {
  const e164 = normalizeWaPhone(phone)
  if (!e164) return ''
  return `https://wa.me/${e164}?text=${encodeURIComponent(text)}`
}

/** Mensaje de recordatorio con el enlace de recuperación del carrito. */
export function buildAbandonedCartMessage(cart: any, recoverUrl: string): string {
  const name = String(cart?.customer_name || '').trim().split(' ')[0]
  const greeting = name ? `Hola ${name} 👋` : 'Hola 👋'
  return `${greeting} Tienes productos apartados en tu carrito de PITAYA LAB. Retoma tu compra aquí: ${recoverUrl}`
}

/**
 * Envía un mensaje de plantilla por WhatsApp Cloud API.
 * `bodyParam` se inserta en el parámetro {{1}} del cuerpo de la plantilla.
 * Devuelve `{ sent: false, reason }` si no está configurado o falla.
 */
export async function sendWhatsAppTemplate(
  config: any,
  to: string,
  templateName: string,
  bodyParam: string
): Promise<{ sent: boolean; messageId?: string | null; error?: string }> {
  const token = String(config.whatsappApiToken || '')
  const phoneNumberId = String(config.whatsappPhoneNumberId || '')
  if (!token || !phoneNumberId) {
    return { sent: false, error: 'WhatsApp Cloud API no configurada' }
  }

  const e164 = normalizeWaPhone(to)
  if (!e164) return { sent: false, error: 'Teléfono del cliente inválido' }

  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: e164,
      type: 'template',
      template: {
        name: templateName,
        language: { code: 'es_MX' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: bodyParam }] },
        ],
      },
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`
    return { sent: false, error: msg }
  }
  return { sent: true, messageId: data?.messages?.[0]?.id || null }
}
