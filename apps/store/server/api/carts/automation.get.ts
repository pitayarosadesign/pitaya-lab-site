import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { emailLayout, BRAND } from '../../utils/emailLayout'
import { getAbandonedCartTemplates, renderBody } from '../../utils/abandonedCartTemplates'
import { sendWhatsAppTemplate } from '../../utils/whatsapp'

// ⏰ Automatización de carritos abandonados (cron).
// Vercel Cron llama GET /api/carts/automation con Authorization: Bearer <CRON_SECRET>.
// - Recordatorio (2h): email a carritos abiertos sin contacto previo.
// - Empujón final (24h): email con 10% (VUELVE10) + WhatsApp si la Cloud API
//   está configurada, solo a carritos que ya recibieron el recordatorio.
// Es idempotente gracias a `contacted_stage` (NULL → reminder → incentive).

const REMINDER_HOURS = 2
const INCENTIVE_HOURS = 24
const BATCH_LIMIT = 50
const SITE_URL = 'https://www.pitayalab.com.mx'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  // 🔐 Solo Vercel Cron (o quien tenga CRON_SECRET).
  const secret = String(config.cronSecret || '')
  if (!secret) {
    throw createError({ statusCode: 503, message: 'Cron no configurado (CRON_SECRET)' })
  }
  const auth = getHeader(event, 'authorization') || ''
  if (auth !== `Bearer ${secret}`) {
    throw createError({ statusCode: 401, message: 'No autorizado' })
  }

  if (!config.resendApiKey || config.resendApiKey === 're_...') {
    return { ok: false, error: 'Resend no configurado' }
  }

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  // Remitente (mismo comportamiento que /api/admin/send-email).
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

  const templates = await getAbandonedCartTemplates(supabaseAdmin)
  const resend = new Resend(config.resendApiKey)

  const now = new Date()
  const reminderThreshold = new Date(now.getTime() - REMINDER_HOURS * 3600 * 1000).toISOString()
  const incentiveThreshold = new Date(now.getTime() - INCENTIVE_HOURS * 3600 * 1000).toISOString()

  // 1) Recordatorio (2h): abiertos sin contacto previo.
  const { data: reminders, error: rErr } = await supabaseAdmin
    .from('abandoned_carts')
    .select('*')
    .in('status', ['open', 'expired'])
    .is('contacted_stage', null)
    .not('customer_email', 'is', null)
    .lte('created_at', reminderThreshold)
    .limit(BATCH_LIMIT)

  if (rErr) throw createError({ statusCode: 500, message: rErr.message })

  // 2) Empujón final (24h): carritos que ya recibieron el recordatorio.
  const { data: incentives, error: iErr } = await supabaseAdmin
    .from('abandoned_carts')
    .select('*')
    .in('status', ['open', 'expired', 'contacted'])
    .eq('contacted_stage', 'reminder')
    .not('customer_email', 'is', null)
    .lte('created_at', incentiveThreshold)
    .limit(BATCH_LIMIT)

  if (iErr) throw createError({ statusCode: 500, message: iErr.message })

  const sent = { reminder: 0, incentive: 0 }
  const errors: string[] = []

  for (const cart of reminders || []) {
    try {
      await sendStageEmail({
        cart,
        template: templates.reminder,
        stage: 'reminder',
        supabaseAdmin,
        resend,
        fromName,
        fromEmail,
        contactEmail,
      })
      sent.reminder++
    } catch (e: any) {
      errors.push(`reminder ${cart.id}: ${e?.message || e}`)
    }
  }

  for (const cart of incentives || []) {
    try {
      await sendStageEmail({
        cart,
        template: templates.incentive,
        stage: 'incentive',
        supabaseAdmin,
        resend,
        fromName,
        fromEmail,
        contactEmail,
      })
      await trySendWhatsApp(config, cart)
      sent.incentive++
    } catch (e: any) {
      errors.push(`incentive ${cart.id}: ${e?.message || e}`)
    }
  }

  return { ok: true, sent, errors }
})

async function sendStageEmail(opts: {
  cart: any
  template: { subject: string; body: string; preview?: string }
  stage: 'reminder' | 'incentive'
  supabaseAdmin: any
  resend: any
  fromName: string
  fromEmail: string
  contactEmail: string
}) {
  const { cart, template, stage, supabaseAdmin, resend, fromName, fromEmail, contactEmail } = opts

  const email = String(cart.customer_email || '').trim().toLowerCase()
  if (!email) return

  const name = String(cart.customer_name || '').trim() || 'cliente'
  const token = String(cart.recover_token || '')

  const replace = (text: string) =>
    String(text || '').split('[Nombre]').join(name).split('[TOKEN]').join(token)

  const subject = replace(template.subject)
  const bodyText = replace(template.body)
  const preheader = replace(template.preview || '')
  const html = renderBody(bodyText, cart, token)

  const { error: sendError } = await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: email,
    replyTo: contactEmail,
    subject,
    html: emailLayout({ title: subject, preheader: preheader || subject, body: html }),
  })
  if (sendError) throw new Error(sendError.message || 'Error enviando correo')

  await supabaseAdmin
    .from('abandoned_carts')
    .update({
      status: 'contacted',
      contacted_stage: stage,
      contacted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', cart.id)
}

// WhatsApp en el empujón final, solo si la Cloud API está configurada.
async function trySendWhatsApp(config: any, cart: any) {
  const token = String(config.whatsappApiToken || '')
  const phoneNumberId = String(config.whatsappPhoneNumberId || '')
  if (!token || !phoneNumberId) return

  const phone = String(cart.customer_phone || '').trim()
  if (!phone) return

  const recoverUrl = `${SITE_URL}/recover/${cart.recover_token}?coupon=VUELVE10`
  const templateName = String(config.whatsappTemplateName || 'abandoned_cart_recovery')
  const result = await sendWhatsAppTemplate(config, phone, templateName, recoverUrl)
  if (!result.sent) {
    console.warn(`WhatsApp no enviado (carrito ${cart.id}):`, result.error)
  }
}
