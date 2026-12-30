import { createClient } from '@supabase/supabase-js'

// GET /favicon.svg
// Genera el favicon a partir del logo SVG configurado en el admin
// (site_config.brand.logo_svg) pintado con el color de marca
// (site_config.brand.logo_color). Sustituye al /favicon.png de 64x64 que
// estaba hardcodeado en nuxt.config y que se veía borroso en móvil.
//
// El color sigue la MISMA regla que el logo del header (BrandLogo.vue):
// `logo_color` o, si está vacío, el color de texto del tema (--color-text).
// Así el icono de la pestaña y el header nunca se contradicen.
const DEFAULT_LOGO_COLOR = '#584236' // var(--color-text) en assets/css/main.css
const CACHE_TTL_MS = 5 * 60 * 1000
const FALLBACK_SVG = '/images/brand/logo-pitayalab.svg'

// El favicon se pide en cada carga de página: se cachea en memoria para no
// consultar Supabase en cada petición.
let cached: { at: number; svg: string } | null = null

function toFaviconSvg(logo: string, color: string): string {
  let svg = logo
    // El prólogo XML y el DOCTYPE no son válidos dentro del documento HTML.
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*(["'])\s*javascript:[^"']*\1/gi, 'href="#"')

  // Si el SVG no viene en currentColor (logo de varios colores), se fuerzan los
  // rellenos para que el icono tome el color de marca.
  if (!/currentColor/i.test(svg)) {
    svg = svg
      .replace(/fill\s*=\s*("(?!none)[^"]*"|'(?!none)[^']*')/gi, 'fill="currentColor"')
      .replace(/stroke\s*=\s*("(?!none)[^"]*"|'(?!none)[^']*')/gi, 'stroke="currentColor"')
  }

  return svg.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\sheight\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\sstyle\s*=\s*"[^"]*"/gi, '')
      .replace(/\scolor\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // `color` es lo que resuelven los fill="currentColor" del SVG.
    return `<svg${cleaned} width="100%" height="100%" style="color:${color}">`
  }).trim()
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'Content-Type', 'image/svg+xml; charset=UTF-8')
  setHeader(
    event,
    'Cache-Control',
    'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'
  )

  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.svg

  try {
    const config = useRuntimeConfig()
    const supabase = createClient(
      config.public.supabaseUrl,
      config.supabaseServiceKey || '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    )

    const { data } = await supabase
      .from('site_config')
      .select('value')
      .eq('key', 'brand')
      .maybeSingle()

    const brand = data?.value || {}
    const color = /^#[0-9a-f]{3,8}$/i.test(brand.logo_color || '')
      ? brand.logo_color
      : DEFAULT_LOGO_COLOR
    const svg = toFaviconSvg(String(brand.logo_svg || ''), color)

    if (svg) {
      cached = { at: Date.now(), svg }
      return svg
    }
  } catch (e) {
    // Sin configuración accesible: se cae al SVG estático de marca.
  }

  return sendRedirect(event, FALLBACK_SVG, 302)
})
