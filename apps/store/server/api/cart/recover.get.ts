import { createClient } from '@supabase/supabase-js'

// 🔁 Recupera un carrito abandonado por su token y lo devuelve en el
// formato que espera el store de carrito (CartItem[]), listo para precargar.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const token = String(getQuery(event).token || '').trim()

  if (!token) {
    throw createError({ statusCode: 400, message: 'Falta el token de recuperación' })
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabaseAdmin
    .from('abandoned_carts')
    .select('*')
    .eq('recover_token', token)
    .maybeSingle()

  if (error) {
    console.error('Error recuperando carrito abandonado:', error.message)
    throw createError({ statusCode: 500, message: error.message })
  }

  if (!data) {
    throw createError({ statusCode: 404, message: 'Enlace de recuperación no válido' })
  }

  // Los items se guardaron en el formato de checkout (precio en centavos).
  // Los convertimos de vuelta al formato del store de carrito (precio en pesos).
  const items = (Array.isArray(data.items) ? data.items : []).map((i: any) => ({
    id: String(i.id ?? ''),
    slug: i.slug || '',
    sku: i.sku ?? null,
    name: i.baseName || String(i.name || '').split(' - ')[0] || 'Producto',
    subtitle: i.description || '',
    price: (Number(i.price) || 0) / 100,
    image: i.image || null,
    variant: i.variantId
      ? { id: String(i.variantId), name: i.variantName || '' }
      : null,
    quantity: Number(i.quantity) || 1,
    stock: i.stock ?? null,
    backorder: !!i.backorder,
    weightKg: i.weightKg ?? null,
    lengthCm: i.lengthCm ?? null,
    widthCm: i.widthCm ?? null,
    heightCm: i.heightCm ?? null,
    minOrderQuantity: i.minOrderQuantity ?? 1,
  }))

  // Marcar como recuperado la primera vez (el enlace sigue funcionando).
  if (data.status === 'open' || data.status === 'expired') {
    await supabaseAdmin
      .from('abandoned_carts')
      .update({
        status: 'recovered',
        recovered_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', data.id)
  }

  return {
    items,
    customer_email: data.customer_email || null,
    customer_name: data.customer_name || null,
  }
})
