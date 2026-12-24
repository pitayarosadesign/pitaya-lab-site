// Re-codifica una lista de videos de site-media a máx. 1080p sin audio (están
// en mute en el carrusel), sube cada versión optimizada a una ruta nueva,
// actualiza las referencias en page_sections y borra el original solo si ya no
// queda referenciado.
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

const VIDEOS = [
  'site-media/video-1796917313293-generated_video__3_.mp4',
]

for (const oldPath of VIDEOS) {
  const base = oldPath.split('/').pop().replace(/\.mp4$/i, '')
  const slug = base.replace(/^video-\d+-/, '')
  const newPath = `site-media/video-${Date.now()}-${slug}-opt.mp4`
  const tmpIn = `/tmp/${base}-in.mp4`
  const tmpOut = `/tmp/${base}-out.mp4`

  // 1) Descargar
  const { data, error } = await sb.storage.from('product-images').download(oldPath)
  if (error) throw error
  const inBuf = Buffer.from(await data.arrayBuffer())
  writeFileSync(tmpIn, inBuf)
  console.log(`[${slug}] descargado ${(inBuf.length / 1048576).toFixed(2)} MB`)

  // 2) Re-codificar: máx. 1080p (no upscale), H.264, sin audio, CRF 28,
  //    faststart para streaming progresivo.
  execSync(
    `ffmpeg -y -i "${tmpIn}" -vf "scale=-2:'min(1080,ih)'" -c:v libx264 -preset slow -crf 28 -an -movflags +faststart "${tmpOut}"`,
    { stdio: 'inherit' }
  )
  const outSize = statSync(tmpOut).size
  console.log(`[${slug}] salida ${(outSize / 1048576).toFixed(2)} MB`)

  // 3) Subir la versión optimizada
  const outBuf = readFileSync(tmpOut)
  const { error: upErr } = await sb.storage.from('product-images').upload(newPath, outBuf, {
    contentType: 'video/mp4',
    cacheControl: '31536000',
    upsert: false,
  })
  if (upErr) throw upErr
  const { data: pub } = sb.storage.from('product-images').getPublicUrl(newPath)
  console.log(`[${slug}] nueva URL: ${pub.publicUrl}`)

  // 4) Actualizar referencias en page_sections
  let updated = 0
  const { data: sections } = await sb.from('page_sections').select('id, content')
  for (const r of sections || []) {
    if (!JSON.stringify(r.content).includes(oldPath)) continue
    const content = JSON.parse(JSON.stringify(r.content))
    if (Array.isArray(content.slides)) {
      for (const slide of content.slides) {
        for (const k of ['media_url', 'poster_url']) {
          if (slide && typeof slide[k] === 'string' && slide[k].includes(oldPath)) {
            slide[k] = slide[k].replace(oldPath, newPath)
          }
        }
      }
    }
    for (const k of ['media_url', 'media_url_mobile', 'poster_url', 'image_url']) {
      if (typeof content[k] === 'string' && content[k].includes(oldPath)) {
        content[k] = content[k].replace(oldPath, newPath)
      }
    }
    const { error: updErr } = await sb.from('page_sections').update({ content }).eq('id', r.id)
    if (updErr) throw updErr
    updated++
    console.log(`[${slug}] sección actualizada: ${r.id}`)
  }
  console.log(`[${slug}] secciones actualizadas: ${updated}`)

  // 5) Verificar que el original ya no esté referenciado y borrarlo
  const { data: after } = await sb.from('page_sections').select('content')
  const stillUsed = (after || []).some((r) => JSON.stringify(r.content).includes(oldPath))
  if (stillUsed) {
    console.warn(`[${slug}] el original sigue referenciado; NO se borra`)
  } else {
    const { error: rmErr } = await sb.storage.from('product-images').remove([oldPath])
    if (rmErr) console.warn(`[${slug}] no se pudo borrar:`, rmErr)
    else console.log(`[${slug}] original borrado: ${oldPath}`)
  }

  rmSync(tmpIn, { force: true })
  rmSync(tmpOut, { force: true })
}

console.log('DONE')
