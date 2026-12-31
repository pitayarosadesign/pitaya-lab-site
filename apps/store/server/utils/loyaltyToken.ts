import { createHmac, timingSafeEqual } from 'node:crypto'

// 🔏 Token firmado (HMAC) que identifica al cliente en /lealtad sin pedirle que
// escriba su número de pedido. Mismo formato que el token de reseñas verificadas
// (webhook.post.ts): base64url(payload).base64url(hmacSha256(payload)).
//
// El token NO modifica la orden ni su order_number: es solo una credencial de
// lectura/canje para el programa de puntos.

export interface LoyaltyTokenPayload {
  email: string
  order_id: string
  exp: number
}

// Vigencia del enlace. Los puntos no expiran, pero el enlace se renueva con
// cada compra (cada correo de confirmación trae uno nuevo).
const LOYALTY_TOKEN_TTL_MS = 180 * 24 * 60 * 60 * 1000

export function signLoyaltyToken(orderId: string, email: string, secret: string): string | null {
  if (!secret || !orderId || !email) return null

  const payload: LoyaltyTokenPayload = {
    email: String(email).trim().toLowerCase(),
    order_id: orderId,
    exp: Date.now() + LOYALTY_TOKEN_TTL_MS,
  }
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret).update(payloadB64).digest('base64url')
  return `${payloadB64}.${sig}`
}

export function verifyLoyaltyToken(token: string, secret: string): LoyaltyTokenPayload | null {
  try {
    const [payloadB64, sigB64] = String(token || '').split('.')
    if (!payloadB64 || !sigB64 || !secret) return null

    const expected = createHmac('sha256', secret).update(payloadB64).digest('base64url')
    const a = Buffer.from(sigB64)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString())
    if (!payload?.email) return null
    if (payload.exp && Date.now() > Number(payload.exp)) return null
    return payload as LoyaltyTokenPayload
  } catch {
    return null
  }
}
