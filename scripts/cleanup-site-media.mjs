// Borra archivos SOBRANTES de `site-media/` en el bucket `product-images`.
// Un archivo es "sobrante" si está en Storage pero NO aparece referenciado en
// ninguna tabla de la BD (page_sections, products, product_images,
// product_variants, fragrance_profiles, site_config, reviews).
//
// Uso:
//   node --env-file=.env scripts/cleanup-site-media.mjs          # dry run (lista)
//   node --env-file=.env scripts/cleanup-site-media.mjs --apply  # borra de verdad
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NUXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY
const APPLY = process.argv.includes('--apply')

if (!URL || !SERVICE_KEY) {
  console.error('Falta NUXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_KEY')
  process.exit(1)
}

const sb = createClient(URL, SERVICE_KEY, { auth: { persistSession: false } })

async function main() {
  // 1) Archivos actuales de site-media
  const { data: files, error } = await sb.storage
    .from('product-images')
    .list('site-media', { limit: 1000 })
  if (error) throw error

  const items = (files || []).map((f) => ({
    path: `site-media/${f.name}`,
    bytes: Number(f.metadata?.size || 0),
  }))
  console.log(`Archivos en site-media: ${items.length}`)

  // 2) Todo el texto referenciable de la BD (para detectar uso)
  let refs = ''

  const { data: sections } = await sb.from('page_sections').select('content')
  for (const r of sections || []) refs += JSON.stringify(r.content) + '\n'

  const { data: prods } = await sb.from('products').select('image, images')
  for (const r of prods || []) refs += (r.image || '') + '\n' + JSON.stringify(r.images) + '\n'

  const { data: pimgs } = await sb.from('product_images').select('url')
  for (const r of pimgs || []) refs += (r.url || '') + '\n'

  const { data: pvars } = await sb.from('product_variants').select('image_url')
  for (const r of pvars || []) refs += (r.image_url || '') + '\n'

  const { data: frags } = await sb.from('fragrance_profiles').select('image_url')
  for (const r of frags || []) refs += (r.image_url || '') + '\n'

  const { data: configs } = await sb.from('site_config').select('value')
  for (const r of configs || []) refs += JSON.stringify(r.value) + '\n'

  const { data: reviews } = await sb.from('reviews').select('image')
  for (const r of reviews || []) refs += (r.image || '') + '\n'

  // 3) Separar referenciados (se conservan) vs sobrantes (se borran)
  const referenced = items.filter((it) => refs.includes(it.path))
  const orphans = items.filter((it) => !refs.includes(it.path))
  const totalBytes = orphans.reduce((s, it) => s + it.bytes, 0)
  console.log(`Referenciados: ${referenced.length} | Sobrantes: ${orphans.length}`)

  console.log('\nREFERENCIADOS (se conservan):')
  for (const it of referenced) {
    console.log(`  + ${it.path}  (${(it.bytes / 1048576).toFixed(2)} MB)`)
  }

  if (!orphans.length) {
    console.log('\nNada que borrar.')
    return
  }

  console.log('\nSOBRANTES (se borrarían):')
  for (const it of orphans) {
    console.log(`  - ${it.path}  (${(it.bytes / 1048576).toFixed(2)} MB)`)
  }
  console.log(`\nTotal sobrantes: ${(totalBytes / 1048576).toFixed(2)} MB`)

  if (!APPLY) {
    console.log('\nModo DRY RUN. Para borrar de verdad: node --env-file=.env scripts/cleanup-site-media.mjs --apply')
    return
  }

  // 4) Borrar vía API (libera el almacenamiento subyacente)
  const { error: rmError } = await sb.storage
    .from('product-images')
    .remove(orphans.map((it) => it.path))
  if (rmError) throw rmError
  console.log(`\nBorrados ${orphans.length} archivos.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
