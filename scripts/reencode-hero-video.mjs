// Re-codifica el video del hero/carrusel a 1080p sin audio, sube la versión
// optimizada a una ruta nueva, actualiza la referencia en page_sections y
// borra el archivo original.
import { createClient } from '@supabase/supabase-js'
import { execSync } from 'node:child_process'
import { writeFileSync, readFileSync, statSync, rmSync } from 'node:fs'

const URL = process.env.NUXT_PUBLIC_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_KEY
if (!URL || !KEY) {
  console.error('Falta NUXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_KEY')
  process.exit(1)
}

const sb = createClient(URL, KEY, { auth: { persistSession: false } })

const OLD_PATH = 'site-media/video-1789838891850-202609160927.mp4'
const NEW_PATH = `site-media/video-${Date.now()}-202609160927-opt.mp4`
const TMP_IN = '/tmp/hero-video-in.mp4'
const TMP_OUT = '/tmp/hero-video-out.mp4'

// 1) Descargar el original
const { data, error } = await sb.storage.from('product-images').download(OLD_PATH)
if (error) throw error
const inBuf = Buffer.from(await data.arrayBuffer())
writeFileSync(TMP_IN, inBuf)
console.log(`Descargado: ${(inBuf.length / 1048576).toFixed(2)} MB`)

// 2) Re-codificar: 1080p, H.264, sin audio (es un video de fondo en mute),
//    CRF 28 y faststart para streaming progresivo.
execSync(
  `ffmpeg -y -i "${TMP_IN}" -vf "scale=-2:1080" -c:v libx264 -preset slow -crf 28 -an -movflags +faststart "${TMP_OUT}"`,
  { stdio: 'inherit' }
)
const outSize = statSync(TMP_OUT).size
console.log(`Salida: ${(outSize / 1048576).toFixed(2)} MB`)

// 3) Subir la versión optimizada
const outBuf = readFileSync(TMP_OUT)
const { error: upErr } = await sb.storage.from('product-images').upload(NEW_PATH, outBuf, {
  contentType: 'video/mp4',
  cacheControl: '31536000',
  upsert: false,
})
if (upErr) throw upErr
const { data: pub } = sb.storage.from('product-images').getPublicUrl(NEW_PATH)
console.log('Nueva URL:', pub.publicUrl)

// 4) Actualizar referencias en page_sections (slides y campos sueltos)
let updated = 0
const { data: sections } = await sb.from('page_sections').select('id, content')
for (const r of sections || []) {
  if (!JSON.stringify(r.content).includes(OLD_PATH)) continue
  const content = JSON.parse(JSON.stringify(r.content))
  if (Array.isArray(content.slides)) {
    for (const slide of content.slides) {
      if (slide && typeof slide.media_url === 'string' && slide.media_url.includes(OLD_PATH)) {
        slide.media_url = slide.media_url.replace(OLD_PATH, NEW_PATH)
      }
      if (slide && typeof slide.poster_url === 'string' && slide.poster_url.includes(OLD_PATH)) {
        slide.poster_url = slide.poster_url.replace(OLD_PATH, NEW_PATH)
      }
    }
  }
  for (const k of ['media_url', 'media_url_mobile', 'poster_url', 'image_url']) {
    if (typeof content[k] === 'string' && content[k].includes(OLD_PATH)) {
      content[k] = content[k].replace(OLD_PATH, NEW_PATH)
    }
  }
  const { error: updErr } = await sb.from('page_sections').update({ content }).eq('id', r.id)
  if (updErr) throw updErr
  updated++
  console.log('Sección actualizada:', r.id)
}
console.log('Secciones actualizadas:', updated)

// 5) Verificar que el original ya no esté referenciado y borrarlo
const { data: sectionsAfter } = await sb.from('page_sections').select('content')
const stillUsed = (sectionsAfter || []).some((r) => JSON.stringify(r.content).includes(OLD_PATH))
if (stillUsed) {
  console.warn('El original sigue referenciado; NO se borra.')
} else {
  const { error: rmErr } = await sb.storage.from('product-images').remove([OLD_PATH])
  if (rmErr) console.warn('No se pudo borrar el original:', rmErr)
  else console.log('Original borrado:', OLD_PATH)
}

rmSync(TMP_IN, { force: true })
rmSync(TMP_OUT, { force: true })
console.log('DONE')
