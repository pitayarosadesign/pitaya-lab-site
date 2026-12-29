// 💬 WhatsApp Cloud API — envío automático del flujo de carrito abandonado.
// Solo se usa cuando WHATSAPP_API_TOKEN y WHATSAPP_PHONE_NUMBER_ID están
// configuradas; si no, el cron envía únicamente el correo.

/** Normaliza un teléfono mexicano a E.164 (52 + 10 dígitos). */
export function normalizeWaPhone(phone: string): string | null {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 10) return `52${digits}`
  if (digits.length === 12 && digits.startsWith('52')) return digits
  return null
}

/**
 * Envía un mensaje de plantilla por WhatsApp Cloud API.
 * `bodyParam` se inserta en el parámetro {{1}} del cuerpo de la plantilla.
 * Devuelve `{ sent: false, error }` si no está configurado o falla.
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
