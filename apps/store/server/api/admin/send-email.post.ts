import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { emailLayout, BRAND } from '../../utils/emailLayout'

// ✉️ Envío de un solo correo desde el panel admin.
// El admin renderiza el HTML del cuerpo; este endpoint lo envuelve en el layout
// de marca y lo envía por Resend. Body: { to, subject, html, preheader? }
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  requireAdminApiToken(event, config.adminApiToken)

  if (!config.resendApiKey || config.resendApiKey === 're_...') {
    return { error: 'Resend no configurado', sent: false }
  }

  const body = await readBody(event).catch(() => ({}))
  const to = String(body?.to || '').trim().toLowerCase()
  const subject = String(body?.subject || '').trim()
  const html = String(body?.html || '').trim()
  const preheader = String(body?.preheader || '').trim()

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { error: 'Correo destino inválido', sent: false }
  }
  if (!subject) return { error: 'El asunto es obligatorio.', sent: false }
  if (!html) return { error: 'El cuerpo del correo está vacío.', sent: false }

  // Remitente desde site_config.email_config (default pedidos@).
  let fromName = 'PITAYA LAB'
  let fromEmail = 'pedidos@pitayalab.com.mx'
  let contactEmail = BRAND.contactEmail

  try {
    const supabaseAdmin = createClient(
      config.public.supabaseUrl,
      config.supabaseServiceKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    )
    const { data: cfg } = await supabaseAdmin
      .from('site_config')
      .select('value')
      .eq('key', 'email_config')
      .limit(1)
    const emailConfig = cfg?.[0]?.value
    if (emailConfig?.fromName) fromName = emailConfig.fromName
    if (emailConfig?.fromEmail) fromEmail = emailConfig.fromEmail
    if (emailConfig?.contactEmail) contactEmail = emailConfig.contactEmail
  } catch (e) {
    console.error('Error leyendo email_config:', e)
  }

  const resend = new Resend(config.resendApiKey)

  try {
    const { error: sendError } = await resend.emails.send({
      from: `${fromName} <${fromEmail}>`,
      to,
      replyTo: contactEmail,
      subject,
      html: emailLayout({
        title: subject,
        preheader: preheader || subject,
        body: html,
      }),
    })
    if (sendError) {
      console.error('Error enviando correo (Resend):', sendError)
      return { error: sendError.message || 'Error enviando correo', sent: false }
    }
    return { sent: true, to }
  } catch (e: any) {
    console.error('Error enviando correo:', e?.message || e)
    return { error: e?.message || 'Error enviando correo', sent: false }
  }
})
