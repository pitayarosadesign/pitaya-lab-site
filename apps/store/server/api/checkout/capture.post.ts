import { createClient } from '@supabase/supabase-js'
import { upsertAbandonedCart } from '../../utils/upsertAbandonedCart'

// 📩 Captura el carrito abandonado apenas el cliente escribe su email, antes
// de llegar a Stripe. Comparte el upsert con /checkout/create vía
// `client_token`, así que ambos endpoints escriben la misma fila.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)

  const token = String(body?.token || '').trim()
  if (!token) {
    throw createError({ statusCode: 400, message: 'Falta el token de carrito' })
  }

  const email = String(body?.email || '').trim()
  if (!email.includes('@')) {
    throw createError({ statusCode: 400, message: 'Email inválido' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // Items en el formato de checkout (precio en centavos), igual que /create,
  // para que el enlace de recuperación precargue el carrito correctamente.
  const items = Array.isArray(body?.items) ? body.items : []
  const subtotal =
    items.reduce(
      (acc: number, i: any) => acc + (Number(i.price) || 0) * (Number(i.quantity) || 0),
      0
    ) / 100

  try {
    const id = await upsertAbandonedCart(supabaseAdmin, token, {
      customer_email: email,
      customer_name: body?.name || null,
      customer_phone: body?.phone || null,
      items,
      subtotal,
      // Envío/descuento aún no conocidos: /create los completa tras cotizar.
      total: subtotal,
    })

    return { ok: true, id }
  } catch (e: any) {
    console.error('Error capturando carrito abandonado:', e?.message)
    throw createError({ statusCode: 500, message: 'No se pudo capturar el carrito' })
  }
})
