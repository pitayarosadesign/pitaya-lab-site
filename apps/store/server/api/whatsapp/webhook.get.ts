// 💬 Verificación del webhook de WhatsApp (Cloud API).
// Meta llama GET con hub.mode=subscribe, hub.verify_token y hub.challenge;
// respondemos el challenge si el token coincide con WHATSAPP_VERIFY_TOKEN.
export default defineEventHandler((event) => {
  const config = useRuntimeConfig()
  const query = getQuery(event)

  const mode = String(query['hub.mode'] || '')
  const token = String(query['hub.verify_token'] || '')
  const challenge = String(query['hub.challenge'] || '')

  const verifyToken = String(config.whatsappVerifyToken || '')
  if (!verifyToken) {
    throw createError({ statusCode: 503, message: 'WHATSAPP_VERIFY_TOKEN no configurado' })
  }

  if (mode === 'subscribe' && token === verifyToken && challenge) {
    return challenge
  }

  throw createError({ statusCode: 403, message: 'Verificación fallida' })
})
