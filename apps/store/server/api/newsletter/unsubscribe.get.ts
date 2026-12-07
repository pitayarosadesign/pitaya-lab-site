import { createClient } from '@supabase/supabase-js'

// 👋 Enlace de baja del newsletter (apunta desde el footer de los correos).
// GET /api/newsletter/unsubscribe?email=cliente@dominio.com
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const page = (title: string, body: string) => `
<!DOCTYPE html>
<html lang="es-MX">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f7f5f1;font-family:Arial,sans-serif;">
  <div style="max-width:520px;margin:60px auto;padding:40px;background:#fff;border:1px solid #e5e0d6;border-radius:16px;text-align:center;">
    <div style="font-family:Georgia,serif;font-size:20px;font-weight:bold;color:#166534;letter-spacing:2px;">PITAYA LAB</div>
    <div style="font-size:13px;color:#815f46;margin-top:4px;">Fragancias que conectan</div>
    <div style="height:1px;background:#e5e0d6;margin:24px 0;"></div>
    <p style="font-size:15px;color:#584236;line-height:1.7;margin:0;">${body}</p>
    <a href="https://www.pitayalab.com.mx" style="display:inline-block;margin-top:24px;font-size:14px;color:#166534;text-decoration:none;font-weight:bold;">← Volver a la tienda</a>
  </div>
</body>
</html>`

  const email = String(getQuery(event).email || '').trim().toLowerCase()

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
    return page('Baja de newsletter', 'El correo indicado no es válido. Revisa el enlace e inténtalo de nuevo.')
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { error } = await supabaseAdmin
    .from('customers')
    .update({
      unsubscribed_at: new Date().toISOString(),
      accepts_marketing: false,
    })
    .eq('email', email)

  setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')

  if (error) {
    console.error('Error dando de baja de newsletter:', error)
    return page('Baja de newsletter', 'No pudimos procesar tu baja. Escríbenos a <a href="mailto:contacto@pitayalab.com.mx" style="color:#166534;">contacto@pitayalab.com.mx</a> y lo resolvemos.')
  }

  return page('Baja de newsletter', 'Listo, ya no recibirás más novedades por correo. 💚')
})
