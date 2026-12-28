import { generateProductText, generateHeroText } from '../../utils/aiText'

// Generación de textos de catálogo con IA (DeepSeek).
// task "product" → ficha de producto (subtitle, description, long_description)
// task "hero"    → copy de bloque/hero (title, subtitle, badge, cta_*)
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const apiKey = String(config.deepseekApiKey || '').trim()

  if (!apiKey) {
    throw createError({ statusCode: 503, message: 'DEEPSEEK_API_KEY no configurada en el servidor' })
  }

  const body = await readBody(event).catch(() => ({}))
  const task = String(body?.task || '').trim()

  if (task === 'product') {
    return await generateProductText(apiKey, body?.context)
  }
  if (task === 'hero') {
    return await generateHeroText(apiKey, body?.context)
  }
  throw createError({ statusCode: 400, message: 'task inválido (usa "product" o "hero")' })
})
