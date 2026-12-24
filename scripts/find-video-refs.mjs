// Diagnóstico: localiza todas las referencias al video del hero en la BD.
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NUXT_PUBLIC_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_KEY
if (!URL || !KEY) {
  console.error('Falta NUXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_KEY')
  process.exit(1)
}

const sb = createClient(URL, KEY, { auth: { persistSession: false } })
const needle = 'video-1789838891850-202609160927'

const { data: sections } = await sb.from('page_sections').select('id, page, type, content')
for (const r of sections || []) {
  if (JSON.stringify(r.content).includes(needle)) {
    console.log(`page_sections id=${r.id} page=${r.page} type=${r.type}`)
    console.log('  media_url       =', r.content?.media_url)
    console.log('  media_url_mobile=', r.content?.media_url_mobile)
    console.log('  poster_url      =', r.content?.poster_url)
    console.log('  slides          =', JSON.stringify(r.content?.slides))
  }
}

const others = [
  ['products', 'id, image, images'],
  ['product_images', 'id, url'],
  ['product_variants', 'id, image_url'],
  ['fragrance_profiles', 'id, image_url'],
  ['site_config', 'id, value'],
  ['reviews', 'id, image'],
]
for (const [table, cols] of others) {
  const { data } = await sb.from(table).select(cols)
  for (const r of data || []) {
    if (JSON.stringify(r).includes(needle)) console.log(`${table} ->`, r)
  }
}

console.log('FIN')
