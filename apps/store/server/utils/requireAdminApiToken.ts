import { timingSafeEqual } from 'node:crypto'

// 🔐 Protege los endpoints internos /api/admin/* del store.
// Compara el header `x-admin-api-token` contra el token compartido (env
// ADMIN_API_TOKEN) que pasa el handler. Si no está configurado, bloquea
// (fail closed) para evitar que estos endpoints queden como open relay.
export function requireAdminApiToken(event: any, expectedToken: string) {
  const expected = String(expectedToken || '').trim()

  if (!expected) {
    throw createError({ statusCode: 503, message: 'Token de admin no configurado en el servidor' })
  }

  const headers = getHeaders(event)
  const provided = String(headers['x-admin-api-token'] || '').trim()

  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw createError({ statusCode: 401, message: 'No autorizado' })
  }
}
