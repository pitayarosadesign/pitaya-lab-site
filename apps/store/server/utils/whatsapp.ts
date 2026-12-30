import { createHmac, timingSafeEqual } from 'node:crypto'

// 💬 WhatsApp Cloud API — envío (plantillas + texto + interactivo) y verificación
// de firma del webhook. Solo se usa cuando WHATSAPP_API_TOKEN y
// WHATSAPP_PHONE_NUMBER_ID están configuradas.

/** Normaliza un teléfono mexicano a E.164 (acepta el "1" móvil: 521 + 10 dígitos). */
export function normalizeWaPhone(phone: string): string | null {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 10) return `52${digits}`
  if (digits.length === 12 && digits.startsWith('52')) return digits
  if (digits.length === 13 && digits.startsWith('521')) return digits
  return null
}

/** Envío genérico a la Cloud API. Devuelve `{ sent, messageId?, error? }`. */
async function sendCloudApiMessage(
  config: any,
  to: string,
  payload: Record<string, unknown>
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
      ...payload,
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`
    return { sent: false, error: msg }
  }
  return { sent: true, messageId: data?.messages?.[0]?.id || null }
}

/** Envía una plantilla aprobada. `bodyParam` rellena el parámetro {{1}}. */
export async function sendWhatsAppTemplate(
  config: any,
  to: string,
  templateName: string,
  bodyParam: string
): Promise<{ sent: boolean; messageId?: string | null; error?: string }> {
  return sendCloudApiMessage(config, to, {
    type: 'template',
    template: {
      name: templateName,
      language: { code: 'es_MX' },
      components: [{ type: 'body', parameters: [{ type: 'text', text: bodyParam }] }],
    },
  })
}

/** Envía un mensaje de texto simple (dentro de la ventana de 24h). */
export async function sendWhatsAppText(
  config: any,
  to: string,
  text: string
): Promise<{ sent: boolean; messageId?: string | null; error?: string }> {
  return sendCloudApiMessage(config, to, {
    type: 'text',
    text: { body: text },
  })
}

/** Envía un mensaje interactivo con botones de respuesta (máx. 3). */
export async function sendWhatsAppInteractive(
  config: any,
  to: string,
  bodyText: string,
  buttons: { id: string; title: string }[]
): Promise<{ sent: boolean; messageId?: string | null; error?: string }> {
  return sendCloudApiMessage(config, to, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: buttons.slice(0, 3).map(b => ({
          type: 'reply',
          reply: { id: b.id, title: b.title },
        })),
      },
    },
  })
}

/** Verifica la firma HMAC-SHA256 del webhook (X-Hub-Signature-256). */
export function verifyWhatsAppSignature(
  appSecret: string,
  rawBody: string,
  signatureHeader: string
): boolean {
  if (!appSecret || !rawBody || !signatureHeader) return false
  const expected = signatureHeader.trim()
  if (!expected.startsWith('sha256=')) return false

  try {
    const hmac = createHmac('sha256', appSecret)
    hmac.update(rawBody, 'utf8')
    const digest = `sha256=${hmac.digest('hex')}`
    const a = Buffer.from(digest, 'utf8')
    const b = Buffer.from(expected, 'utf8')
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}
