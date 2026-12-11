import { createClient } from '@supabase/supabase-js'

// ⭐ PITAYA LAB — API de reseñas (store)
// Recibe la reseña que el cliente envía desde la página /resena y la guarda
// en la tabla `reviews` de Supabase con status='pending' (pendiente de aprobación).
// Si el cliente sube una foto, la sube al bucket público 'product-images' de
// Supabase Storage y guarda su URL. La dueña la aprueba desde el panel admin.

// ===== Anti-spam y moderación =====

// Quita etiquetas HTML para guardar el texto limpio.
function stripHtml(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// Detecta enlaces, correos y dominios sueltos para bloquear spam/autopromoción.
function containsLink(text) {
  return /(https?:\/\/|www\.|[\w.+-]+@[\w-]+\.[\w.-]+|[\w-]+\.(?:com|net|org|mx|io|co|me|info|biz|xyz|click|shop|store|link|online|site|app|dev|ai)\b)/i.test(text)
}

// Rate limit por IP (mejor esfuerzo en serverless: estado por instancia).
const RATE_WINDOW_MS = 10 * 60 * 1000
const RATE_MAX = 3
const rateBuckets = new Map()

function clientIp(event) {
  const fwd = event?.node?.req?.headers?.['x-forwarded-for']
  const first = Array.isArray(fwd) ? fwd[0] : String(fwd || '').split(',')[0]
  return first.trim() || event?.node?.req?.socket?.remoteAddress || 'unknown'
}

function isRateLimited(ip) {
  const now = Date.now()
  const bucket = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS)
  bucket.push(now)
  rateBuckets.set(ip, bucket)
  return bucket.length > RATE_MAX
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  if (!config.public.supabaseUrl || !config.supabaseServiceKey) {
    console.warn('Supabase no configurado, no se puede guardar la reseña')
    throw createError({ statusCode: 500, message: 'El sistema de reseñas no está configurado. Intenta más tarde.' })
  }

  const body = await readBody(event).catch(() => ({}))

  // 🪤 Honeypot: campo oculto que un humano nunca llena. Si llega con contenido,
  // es un bot; devolvemos un éxito falso para no delatar el filtro.
  if (body.website && String(body.website).trim()) {
    return { success: true, status: 'received' }
  }

  const name = stripHtml(body.name).slice(0, 100)
  const comment = stripHtml(body.comment).slice(0, 2000)
  const productName = stripHtml(body.product).slice(0, 120) || null
  const rating = Math.min(5, Math.max(1, Number(body.rating) || 5))

  // Validar campos obligatorios
  if (name.length < 2) {
    throw createError({ statusCode: 400, message: 'El nombre es obligatorio.' })
  }
  if (comment.length < 5) {
    throw createError({ statusCode: 400, message: 'El comentario es obligatorio.' })
  }

  // 🔗 No se permiten enlaces ni correos en la reseña
  if (containsLink(name) || containsLink(comment) || containsLink(productName || '')) {
    throw createError({ statusCode: 400, message: 'No se permiten enlaces ni correos en la reseña.' })
  }

  // 🛡️ Límite de envíos por IP
  if (isRateLimited(clientIp(event))) {
    throw createError({ statusCode: 429, message: 'Has enviado demasiadas reseñas. Intenta más tarde.' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // Subir la foto si el cliente la proporcionó (base64)
  let imageUrl = null
  const photo = body.photo // { name, data (base64) }
  if (photo?.data && photo?.name) {
    try {
      const ext = (photo.name.split('.').pop() || 'jpg').toLowerCase()
      const allowedExt = ['png', 'jpeg', 'jpg', 'webp', 'gif']
      if (allowedExt.includes(ext)) {
        const base64Data = photo.data.replace(/^data:.*?;base64,/, '')
        const buffer = Buffer.from(base64Data, 'base64')
        const timestamp = Date.now()
        const sanitized = photo.name.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()
        const filePath = `reviews/${timestamp}-${sanitized}`

        const contentTypeMap = {
          png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg',
          webp: 'image/webp', gif: 'image/gif',
        }

        const { error: uploadError } = await supabaseAdmin.storage
          .from('product-images')
          .upload(filePath, buffer, {
            contentType: contentTypeMap[ext] || 'application/octet-stream',
            cacheControl: '31536000',
            upsert: false,
          })

        if (!uploadError) {
          const { data: publicUrl } = supabaseAdmin.storage
            .from('product-images')
            .getPublicUrl(filePath)
          imageUrl = publicUrl?.publicUrl || null
        } else {
          console.error('Error subiendo foto de reseña:', uploadError)
        }
      }
    } catch (uploadEx) {
      console.error('Error procesando foto de reseña:', uploadEx)
    }
  }

  // product_id: se guarda directo si llega del link de reseña; si no, se
  // intenta resolver por el nombre del producto (emparejado exacto, ignorando
  // mayúsculas/minúsculas y espacios extra).
  let productId = typeof body.product_id === 'string' && body.product_id.trim()
    ? body.product_id.trim()
    : null
  if (!productId && productName) {
    try {
      const { data: matches } = await supabaseAdmin
        .from('products')
        .select('id, name')
        .ilike('name', productName)
        .limit(10)
      const exact = (matches || []).find(
        (m: any) => String(m?.name || '').trim().toLowerCase() === productName.toLowerCase()
      )
      productId = exact?.id || null
    } catch (resolveEx) {
      console.warn('No se pudo resolver product_id por nombre:', resolveEx)
    }
  }

  // Guardar la reseña en la tabla (status default 'pending')
  const { data, error } = await supabaseAdmin
    .from('reviews')
    .insert({
      name,
      email: stripHtml(body.email).slice(0, 254) || null,
      product: productName,
      product_id: productId,
      rating,
      comment,
      image_url: imageUrl,
      status: 'pending',
    })
    .select('id, status')
    .single()

  if (error) {
    console.error('Error guardando reseña:', error)
    throw createError({ statusCode: 500, message: 'No se pudo guardar tu reseña. Intenta más tarde.' })
  }

  return { success: true, id: data?.id, status: data?.status, message: 'Reseña recibida. ¡Gracias!' }
})
