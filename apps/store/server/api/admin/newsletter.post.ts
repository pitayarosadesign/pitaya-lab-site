import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { emailLayout, BRAND } from '../../utils/emailLayout'

// ✉️ Envía una newsletter a todos los clientes (excepto los dados de baja).
// Llamado por el panel admin vía el proxy /api/customers/newsletter.
// Cada destinatario recibe su propio correo (con enlace de baja personalizado).
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  if (!config.resendApiKey || config.resendApiKey === 're_...') {
    return { error: 'Resend no configurado', sent: false }
  }

  const body = await readBody(event).catch(() => ({}))
  const subject = String(body?.subject || '').trim()
  const message = String(body?.body || '').trim()

  if (!subject) return { error: 'El asunto es obligatorio.', sent: false }
  if (!message) return { error: 'El contenido es obligatorio.', sent: false }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // Remitente desde site_config.email_config (default pedidos@).
  let fromName = 'PITAYA LAB'
  let fromEmail = 'pedidos@pitayalab.com.mx'
  let contactEmail = BRAND.contactEmail

  try {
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

  // Destinatarios: todos los clientes con email que no se hayan dado de baja.
  const { data: customers, error } = await supabaseAdmin
    .from('customers')
    .select('email')
    .is('unsubscribed_at', null)
    .not('email', 'is', null)

  if (error) {
    console.error('Error leyendo clientes para newsletter:', error)
    return { error: error.message, sent: false }
  }

  // Deduplica y valida emails.
  const seen = new Set<string>()
  const recipients: string[] = []
  for (const c of (customers || []) as any[]) {
    const email = String(c?.email || '').trim().toLowerCase()
    if (!email || seen.has(email)) continue
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue
    seen.add(email)
    recipients.push(email)
  }

  if (recipients.length === 0) {
    return { error: 'No hay clientes a quienes enviar.', sent: false }
  }

  // Convierte el texto plano a HTML seguro (escapado) con saltos de línea.
  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const messageHtml = escapeHtml(message)
    .split(/\r?\n/)
    .map(line => (line ? `<p style="margin:0 0 12px;">${line}</p>` : '<div style="height:12px;"></div>'))
    .join('')

  const newsletterBody = `
    <div style="font-family:Arial,sans-serif;font-size:15px;color:${BRAND.earth.body};line-height:1.7;">
      ${messageHtml}
    </div>
  `

  const from = `${fromName} <${fromEmail}>`
  const unsubBase = `${BRAND.siteUrl}/api/newsletter/unsubscribe`
  const resend = new Resend(config.resendApiKey)

  const BATCH_SIZE = 100
  let sentCount = 0
  const errors: string[] = []

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const chunk = recipients.slice(i, i + BATCH_SIZE)

    const emails = chunk.map((email) => {
      const unsubLink = `${unsubBase}?email=${encodeURIComponent(email)}`
      const personalizedBody = `
        ${newsletterBody}
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid ${BRAND.earth.border};">
          <p style="font-family:Arial,sans-serif;font-size:12px;color:${BRAND.earth.muted};line-height:1.7;margin:0;">
            Recibes este correo porque eres cliente de ${BRAND.name}.<br/>
            ¿No quieres recibir más novedades?
            <a href="${unsubLink}" style="color:${BRAND.green.base};">Darme de baja</a>
          </p>
        </div>
      `
      return {
        from,
        to: email,
        replyTo: contactEmail,
        subject,
        html: emailLayout({
          title: subject,
          preheader: subject,
          body: personalizedBody,
        }),
      }
    })

    try {
      const result: any = await resend.batch.send(emails)
      if (result?.error) {
        errors.push(result.error?.message || JSON.stringify(result.error))
      } else {
        sentCount += (result?.data || []).length
      }
    } catch (e: any) {
      errors.push(e?.message || String(e))
    }
  }

  if (sentCount === 0) {
    return { error: `No se pudo enviar: ${errors.join('; ')}`, sent: false }
  }

  return {
    sent: true,
    count: sentCount,
    total: recipients.length,
    errors: errors.length ? errors : undefined,
  }
})
