import { createClient } from '@supabase/supabase-js'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  // Aumentar el límite del body a 50MB para permitir subir varias imágenes
  // (producto + variantes) en base64 sin que falle el guardado.
  const body = await readBody(event, { sizeLimit: 50 * 1024 * 1024 })

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { id, product, images, variants, variantProfileIds, variantOptions } = body

    // 1. Actualizar producto
    const { error } = await supabaseAdmin
      .from('products')
      .update(product)
      .eq('id', id)

    if (error) throw error

    // 2. Gestionar variantes.
    //    Prioridad de modelos (un producto usa UNO solo):
    //      a) variantOptions  → modelo flexible por dimensiones (Color, Tamaño…).
    //      b) variantProfileIds → legacy: solo aroma (productos de tienda).
    //      c) variants → legacy: variantes manuales de texto libre.
    const hasVariantOptions = variantOptions && Array.isArray(variantOptions.combinations)
    const isSelectionBased = !hasVariantOptions && Array.isArray(variantProfileIds)
    const isManualVariants = !hasVariantOptions && !isSelectionBased && Array.isArray(variants)

    const baseSku = product?.sku || ''
    if (hasVariantOptions) {
      await syncVariantOptions(supabaseAdmin, id, variantOptions, baseSku)
    } else if (isSelectionBased) {
      await syncVariantsByProfiles(supabaseAdmin, id, variantProfileIds, baseSku)
    } else if (isManualVariants) {
      await syncManualVariants(supabaseAdmin, id, variants, baseSku)
    }

    // 3. Recalcular stock principal como suma del stock de las variantes
    //    (solo modelo flexible por dimensiones; sin variantes se conserva el
    //    stock enviado en el formulario).
    if (hasVariantOptions && Array.isArray(variantOptions.combinations) && variantOptions.combinations.length > 0) {
      const totalStock = variantOptions.combinations.reduce((sum, c) => sum + (parseInt(c.stock) || 0), 0)
      await supabaseAdmin
        .from('products')
        .update({ stock: totalStock })
        .eq('id', id)
    }

    // 4. Si hay imágenes nuevas para subir
    if (Array.isArray(images) && images.length > 0) {
      const hasPrimary = images.some(img => img.is_primary)
      if (hasPrimary) {
        await supabaseAdmin
          .from('product_images')
          .update({ is_primary: false })
          .eq('product_id', id)
      }

      for (let i = 0; i < images.length; i++) {
        const img = images[i]

        if (img._new && img.data) {
          const ext = (img.name || 'image.png').split('.').pop()
          const filePath = `${id}/${Date.now()}-${i}.${ext}`
          const base64Data = img.data.replace(/^data:image\/\w+;base64,/, '')
          const buffer = Buffer.from(base64Data, 'base64')

          const { error: uploadError } = await supabaseAdmin.storage
            .from('product-images')
            .upload(filePath, buffer, {
              contentType: img.type || 'image/png',
              cacheControl: '31536000',
              upsert: false,
            })

          if (uploadError) throw uploadError

          const { data: publicUrl } = supabaseAdmin.storage
            .from('product-images')
            .getPublicUrl(filePath)

          await supabaseAdmin.from('product_images').insert({
            product_id: id,
            url: publicUrl.publicUrl,
            alt_text: product.name || '',
            sort_order: i,
            is_primary: img.is_primary || false,
          })
        }
      }
    }

    // 5. Actualizar is_primary y sort_order de imágenes existentes
    if (Array.isArray(images) && images.length > 0) {
      const hasPrimary = images.some(img => img.is_primary)
      if (hasPrimary) {
        await supabaseAdmin
          .from('product_images')
          .update({ is_primary: false })
          .eq('product_id', id)
      }

      for (let i = 0; i < images.length; i++) {
        const img = images[i]
        if (img.id && !img._new) {
          await supabaseAdmin
            .from('product_images')
            .update({
              is_primary: img.is_primary || false,
              sort_order: i,
            })
            .eq('id', img.id)
        }
      }
    }

    return { success: true }
  } catch (e) {
    throw createError({ statusCode: 500, message: e.message })
  }
})

// ============================================
// Sincronizar variantes basadas en selección de perfiles aromáticos
// ============================================
// profileIds puede ser:
//   - array de strings (solo IDs, backward compat): stock/sku/gtin por defecto
//   - array de objetos { profileId, stock, sku, gtin }: datos por variante
async function syncVariantsByProfiles(supabaseAdmin, productId, profileIds, baseSku = '') {
  // Normalizar a array de objetos
  const selections = (profileIds || []).map(item =>
    typeof item === 'string' ? { profileId: item } : item
  )
  const selectedProfileIdSet = new Set(selections.map(s => s.profileId))

  // Obtener los perfiles aromáticos seleccionados (con sus datos)
  let selectedProfiles = []
  if (selectedProfileIdSet.size > 0) {
    const { data: profiles, error: pError } = await supabaseAdmin
      .from('fragrance_profiles')
      .select('id, name, slug, subtitle, image_url')
      .in('id', Array.from(selectedProfileIdSet))
      .eq('is_active', true)

    if (pError) throw pError
    selectedProfiles = profiles || []
  }

  // Obtener las variantes existentes del producto
  const { data: existingVariants, error: existingError } = await supabaseAdmin
    .from('product_variants')
    .select('id, fragrance_profile_id')
    .eq('product_id', productId)

  if (existingError) throw existingError

  const existing = existingVariants || []

  // Variantes que hay que ELIMINAR:
  //   - las que apuntan a un perfil que ya no está seleccionado
  //   - las huérfanas (fragrance_profile_id = null), ya que en modo de selección
  //     reemplazamos el conjunto completo de variantes del producto por las que
  //     corresponden a los perfiles aromáticos seleccionados. Esto evita
  //     duplicados (ej. un "Xcaret" viejo sin perfil + un "Xcaret" nuevo).
  const toDelete = existing.filter(v => !selectedProfileIdSet.has(v.fragrance_profile_id))
  if (toDelete.length > 0) {
    const { error: delError } = await supabaseAdmin
      .from('product_variants')
      .delete()
      .in('id', toDelete.map(v => v.id))
    if (delError) throw delError
  }

  // Para cada perfil seleccionado, crear la variante si no existe
  // (usamos el id de la variante existente si ya tiene ese perfil)
  const existingByProfile = new Map(
    existing.filter(v => v.fragrance_profile_id).map(v => [v.fragrance_profile_id, v])
  )

  for (let i = 0; i < selectedProfiles.length; i++) {
    const profile = selectedProfiles[i]
    const selection = selections.find(s => s.profileId === profile.id) || {}
    const existingVar = existingByProfile.get(profile.id)

    // SKU: usar el proporcionado o generar uno automáticamente
    const variantSku = selection.sku
      ? selection.sku
      : (profile.slug
          ? `${baseSku}-${profile.slug.toUpperCase()}`
          : `${baseSku}-${profile.name.replace(/\s+/g, '').toUpperCase()}`)

    // Resolver imagen de la variante:
    //   El admin envía `selection.imageUrl` (una imagen elegida de la galería
    //   del producto, o vacío si no se asignó ninguna).
    //   - Si viene una URL, se usa esa imagen para la variante.
    //   - Si viene vacío, se limpia la imagen de la variante para que en la
    //     tienda se muestre la imagen principal del producto (sin fallback al
    //     perfil aromático, que es material editorial de la tarjeta olfativa).
    const hasExplicitImage = typeof selection.imageUrl === 'string' && selection.imageUrl.trim() !== ''
    let variantImageUrl = hasExplicitImage ? selection.imageUrl.trim() : null

    // Resolver precio de la variante: el proporcionado o null (usará el del producto).
    const variantPrice = (!selection.price || selection.price === '') ? null : parseFloat(selection.price)
    const variantCompareAt = (!selection.compare_at_price || selection.compare_at_price === '') ? null : parseFloat(selection.compare_at_price)

    const variantData = {
      name: profile.name,
      sku: variantSku,
      description: profile.subtitle || null,
      fragrance_profile_id: profile.id,
      sort_order: i,
      is_active: true,
      stock: selection.stock !== undefined ? parseInt(selection.stock) || 0 : 0,
      gtin: selection.gtin || null,
      price: variantPrice,
      compare_at_price: variantCompareAt,
      image_url: variantImageUrl,
    }

    if (existingVar) {
      // Actualizar (preservar stock/sku/gtin si se proporcionaron)
      const updateData = {
        name: profile.name,
        description: profile.subtitle || null,
        sort_order: i,
        is_active: true,
      }
      if (selection.stock !== undefined) updateData.stock = parseInt(selection.stock) || 0
      if (selection.sku) updateData.sku = selection.sku
      if (selection.gtin !== undefined) updateData.gtin = selection.gtin || null
      if (selection.price !== undefined) updateData.price = variantPrice
      if (selection.compare_at_price !== undefined) updateData.compare_at_price = variantCompareAt
      // La imagen de la variante ya se resolvió arriba (conservar existente o usar la del perfil).
      updateData.image_url = variantImageUrl

      const { error: updError } = await supabaseAdmin
        .from('product_variants')
        .update(updateData)
        .eq('id', existingVar.id)
      if (updError) throw updError
    } else {
      // Insertar
      const { error: insError } = await supabaseAdmin
        .from('product_variants')
        .insert({
          product_id: productId,
          ...variantData,
        })
      if (insError) throw insError
    }
  }
}

// ============================================
// (Backward compat) Sincronizar variantes manuales (formato texto libre)
// ============================================
async function syncManualVariants(supabaseAdmin, productId, variants, baseSku = '') {
  const { data: existingVariants, error: existingError } = await supabaseAdmin
    .from('product_variants')
    .select('id')
    .eq('product_id', productId)

  if (existingError) throw existingError

  const existingIds = existingVariants?.map(v => v.id) || []
  const keptIds = variants.filter(v => v.id).map(v => v.id)
  const toDelete = existingIds.filter(idExistent => !keptIds.includes(idExistent))

  if (toDelete.length > 0) {
    const { error: delError } = await supabaseAdmin
      .from('product_variants')
      .delete()
      .in('id', toDelete)
    if (delError) throw delError
  }

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i]
    const variantData = {
      name: v.name,
      sku: v.sku,
      description: v.description || null,
      price: v.price ? parseFloat(v.price) : null,
      compare_at_price: v.compare_at_price ? parseFloat(v.compare_at_price) : null,
      stock: v.stock ? parseInt(v.stock) || 0 : 0,
      is_active: v.is_active !== false,
      sort_order: i,
    }

    if (v.id) {
      await supabaseAdmin.from('product_variants').update(variantData).eq('id', v.id)
    } else {
      await supabaseAdmin.from('product_variants').insert({ product_id: productId, ...variantData })
    }
  }
}

// ============================================
// Sincronizar variantes por dimensiones (modelo flexible)
// ============================================
// Recibe { type1, type2, isAroma1, isAroma2, combinations: [...] } y
// reemplaza por completo las variantes del producto. Cada combinación:
//   { value1, value2, label, sku, price, stock }
// Si una dimensión es Aroma, se vincula al perfil aromático por NOMBRE
// (para que la tienda muestre la tarjeta olfativa).
async function syncVariantOptions(supabaseAdmin, productId, variantOptions, baseSku = '') {
  const { type1, type2, isAroma1, isAroma2 } = variantOptions
  const combinations = Array.isArray(variantOptions.combinations) ? variantOptions.combinations : []

  // Resolver id del perfil aromático por nombre (solo si la dimensión es Aroma)
  const resolveProfileId = async (value, isAroma) => {
    if (!isAroma || !value) return null
    const { data } = await supabaseAdmin
      .from('fragrance_profiles')
      .select('id')
      .eq('name', value)
      .maybeSingle()
    return data?.id || null
  }

  // 0. Capturar las variantes actuales para preservar imagen/GTIN que el
  // editor de dimensiones no gestiona (al migrar productos legacy de aroma).
  const { data: existing } = await supabaseAdmin
    .from('product_variants')
    .select('name, image_url, gtin, compare_at_price')
    .eq('product_id', productId)
  const existingByName = new Map((existing || []).map(v => [v.name, v]))

  // 1. Borrar TODAS las variantes actuales del producto (reemplazo completo).
  const { error: delError } = await supabaseAdmin
    .from('product_variants')
    .delete()
    .eq('product_id', productId)
  if (delError) throw delError

  if (combinations.length === 0) return

  // 2. Insertar una variante por cada combinación.
  const rows = []
  for (let i = 0; i < combinations.length; i++) {
    const c = combinations[i]

    // SKU: el capturado o generado de forma estable a partir del label.
    const skuSuffix = String(c.label || `opcion-${i + 1}`)
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim()
    const sku = c.sku || `${baseSku}-${skuSuffix}`.toUpperCase()

    const profileId = (await resolveProfileId(c.value1, isAroma1)) || (await resolveProfileId(c.value2, isAroma2))

    // Preservar imagen/GTIN de la variante previa con el mismo nombre (label).
    const prev = existingByName.get(c.label)

    rows.push({
      product_id: productId,
      name: c.label,
      sku,
      fragrance_profile_id: profileId || null,
      option_type_1: type1 || null,
      option_value_1: c.value1 ?? null,
      option_type_2: type2 || null,
      option_value_2: c.value2 ?? null,
      price: (c.price === null || c.price === undefined || c.price === '') ? null : parseFloat(c.price),
      // Precio tachado por combinación: el editor manda el valor; si un
      // cliente antiguo no lo envía, se preserva el previo con el mismo nombre.
      compare_at_price: c.compareAtPrice !== undefined ? (c.compareAtPrice === '' || c.compareAtPrice == null ? null : parseFloat(c.compareAtPrice)) : (prev?.compare_at_price ?? null),
      stock: (c.stock === undefined || c.stock === null || c.stock === '') ? 0 : (parseInt(c.stock) || 0),
      // Imagen por combinación: el valor enviado por el editor manda; si un
      // cliente antiguo no lo envía (undefined), se preserva el previo.
      image_url: c.imageUrl !== undefined ? (c.imageUrl || null) : (prev?.image_url || null),
      // GTIN por combinación: el valor enviado por el editor manda; si un
      // cliente antiguo no lo envía (undefined), se preserva el previo.
      gtin: c.gtin !== undefined ? c.gtin : (prev?.gtin || null),
      sort_order: i,
      is_active: true,
    })
  }

  const { error: insError } = await supabaseAdmin
    .from('product_variants')
    .insert(rows)
  if (insError) throw insError
}
