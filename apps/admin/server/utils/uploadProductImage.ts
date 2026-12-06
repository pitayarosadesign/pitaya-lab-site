import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Sube una imagen (base64) al bucket `product-images` y devuelve la URL pública.
 * Mismo bucket que usa el editor de productos.
 */
export async function uploadProductImage(
  supabaseAdmin: SupabaseClient,
  productId: string,
  file: { name?: string; type?: string; data?: string },
  index = 0,
): Promise<string> {
  if (!file?.data) throw createError({ statusCode: 400, message: 'Imagen inválida' })

  const name = file.name || `image-${index}.jpg`
  const ext = (name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const filePath = `${productId}/${index}.${ext}`
  const base64Data = String(file.data).replace(/^data:image\/\w+;base64,/, '')
  const buffer = Buffer.from(base64Data, 'base64')

  const { error } = await supabaseAdmin.storage
    .from('product-images')
    .upload(filePath, buffer, {
      contentType: file.type || 'image/jpeg',
      cacheControl: '31536000',
      upsert: true,
    })
  if (error) throw createError({ statusCode: 500, message: error.message })

  const { data: publicUrl } = supabaseAdmin.storage
    .from('product-images')
    .getPublicUrl(filePath)

  return publicUrl.publicUrl
}
