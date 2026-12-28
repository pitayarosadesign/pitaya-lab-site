// Utilidades de generación de textos con IA (DeepSeek, API OpenAI-compatible).
// Se usan únicamente desde endpoints del server del admin; la API key nunca
// sale al cliente.

const DEEPSEEK_CHAT_URL = 'https://api.deepseek.com/chat/completions'
const DEFAULT_MODEL = 'deepseek-chat'

// Tono y contexto de marca compartido por todos los prompts.
const BRAND_SYSTEM = [
  'Eres redactor senior de e-commerce de PITAYA LAB, marca mexicana de velas de soya, aceites aromáticos para difusores y brumas ecológicas.',
  'Tono: premium, sensorial, natural, acogedor y sobrio. Sin exageraciones, sin promesas médicas ni curativas, sin emojis, sin markdown, sin comillas tipográficas.',
  'Escribes en español de México. Responde únicamente con un json válido (sin texto fuera del json).',
].join(' ')

export async function generateProductText(apiKey: string, context: any) {
  const name = String(context?.name || '').trim()
  const category = String(context?.category || '').trim()
  const badge = String(context?.badge || '').trim()
  const packLabel = String(context?.pack_label || '').trim()
  const salesChannel = String(context?.sales_channel || '').trim()
  const scents = Array.isArray(context?.scents)
    ? context.scents.filter(Boolean).map((s: any) => String(s).trim()).filter(Boolean)
    : []

  if (!name) throw createError({ statusCode: 400, message: 'Falta el nombre del producto' })

  const user = [
    'Genera los textos de ficha para este producto:',
    `- Nombre: ${name}`,
    category ? `- Categoría: ${category}` : null,
    badge ? `- Distintivo (badge): ${badge}` : null,
    packLabel ? `- Presentación: ${packLabel}` : null,
    salesChannel ? `- Canal de venta: ${salesChannel}` : null,
    scents.length ? `- Aromas/variantes: ${scents.join(', ')}` : null,
    '',
    'Devuelve un json con exactamente estas claves:',
    '{',
    '  "subtitle": "frase corta (3 a 8 palabras) que acompaña al nombre",',
    '  "description": "1 o 2 frases (máx 30 palabras) para la tarjeta del catálogo, con un beneficio sensorial",',
    '  "long_description": "3 párrafos cortos separados por dos saltos de línea (\\n\\n). Párrafo 1: qué es y para qué. Párrafo 2: experiencia sensorial, materiales y notas. Párrafo 3: modo de uso, duración o a quién regalar."',
    '}',
  ].filter(Boolean).join('\n')

  return callJson(apiKey, user)
}

export async function generateHeroText(apiKey: string, context: any) {
  const page = String(context?.page || 'home').trim()
  const type = String(context?.type || 'hero').trim()
  const current = context?.current && typeof context.current === 'object' ? context.current : {}

  const user = [
    `Genera el copy de un bloque "${type}" de la página "${page}".`,
    'Copy actual (para mantener el tono, no necesariamente el texto):',
    JSON.stringify({
      title: current.title || '',
      subtitle: current.subtitle || '',
      badge: current.badge || '',
      cta_text: current.cta_text || '',
      cta_secondary_text: current.cta_secondary_text || '',
    }),
    '',
    'Devuelve un json con exactamente estas claves:',
    '{',
    '  "title": "titular impactante de 4 a 9 palabras; usa \\n para un salto de línea si mejora el ritmo",',
    '  "subtitle": "1 frase (máx 20 palabras) que complementa el titular",',
    '  "badge": "etiqueta superior de 2 a 4 palabras",',
    '  "cta_text": "botón principal de 2 a 4 palabras",',
    '  "cta_secondary_text": "botón secundario de 2 a 4 palabras (usa \"\" si no aplica)"',
    '}',
  ].join('\n')

  return callJson(apiKey, user)
}

async function callJson(apiKey: string, userPrompt: string) {
  let lastError: any = null
  // Dos intentos: con response_format json_object el fallo es poco frecuente,
  // pero de vez en cuando el modelo devuelve JSON con ruido. Un reintento
  // suele resolverlo sin afectar la UX.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const content = await callChat(apiKey, userPrompt)
      return parseJsonLoose(content)
    } catch (e) {
      lastError = e
    }
  }
  throw lastError
}

async function callChat(apiKey: string, userPrompt: string) {
  const body = {
    model: DEFAULT_MODEL,
    messages: [
      { role: 'system', content: BRAND_SYSTEM },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.6,
    max_tokens: 1500,
    response_format: { type: 'json_object' },
  }

  const res = await fetch(DEEPSEEK_CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw createError({
      statusCode: 502,
      message: `DeepSeek API respondió ${res.status}: ${text.slice(0, 300)}`,
    })
  }

  const data = await res.json()
  const content = data?.choices?.[0]?.message?.content
  if (!content) throw createError({ statusCode: 502, message: 'DeepSeek no devolvió contenido' })
  return content
}

// Extrae el primer objeto JSON de la respuesta, tolerando fences ```json y
// texto alrededor. Aunque se pide response_format json_object, esto evita
// romper si el modelo añade ruido.
function parseJsonLoose(text: string) {
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim()

  // 1) Intento directo: en modo json_object la respuesta suele ser el objeto puro.
  try {
    return JSON.parse(cleaned)
  } catch (e) {
    // continuar con la extracción tolerante
  }

  // 2) Extraer el primer bloque { ... } tolerando texto alrededor.
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw createError({
      statusCode: 502,
      message: 'Respuesta de IA no válida (sin JSON): ' + text.slice(0, 300),
    })
  }
  const candidate = cleaned.slice(start, end + 1)
  try {
    return JSON.parse(candidate)
  } catch (e) {
    throw createError({
      statusCode: 502,
      message: 'Respuesta de IA no válida (JSON malformado): ' + candidate.slice(0, 300),
    })
  }
}
