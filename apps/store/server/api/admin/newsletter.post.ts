import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { emailLayout, BRAND } from '../../utils/emailLayout'

// ✉️ Envía una newsletter a los clientes.
// Body: { subject, intro, heroImage?, productIds?, audience? }
//   audience: 'all' (default) | 'new' (solo quienes no recibieron la última campaña)
// Registra la campaña y sus destinatarios para poder filtrar "no enviados".
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  requireAdminApiToken(event, config.adminApiToken)

  if (!config.resendApiKey || config.resendApiKey === 're_...') {
    return { error: 'Resend no configurado', sent: false }
  }

  const body = await readBody(event).catch(() => ({}))
  const subject = String(body?.subject || '').trim()
  const intro = String(body?.intro || body?.body || '').trim()
  const heroImage = String(body?.heroImage || '').trim()
  const productIds = Array.isArray(body?.productIds) ? body.productIds.map(String) : []
  const audience = body?.audience === 'new' ? 'new' : 'all'
  const ctaLabel = String(body?.ctaLabel || '').trim()
  const ctaUrl = String(body?.ctaUrl || '').trim()
  const testEmail = String(body?.testEmail || '').trim()
  const isTest = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)

  if (!subject) return { error: 'El asunto es obligatorio.', sent: false }
  if (!intro && productIds.length === 0) {
    return { error: 'Agrega un mensaje o al menos un producto destacado.', sent: false }
  }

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
    // Remitente propio del newsletter (fallback al transaccional si está vacío).
    if (emailConfig?.newsletterFromName) fromName = emailConfig.newsletterFromName
    if (emailConfig?.newsletterFromEmail) fromEmail = emailConfig.newsletterFromEmail
  } catch (e) {
    console.error('Error leyendo email_config:', e)
  }

  // Destinatarios: si es una prueba, un solo correo y no se registra campaña.
  let recipients: { id: string | null; email: string }[] = []

  if (isTest) {
    recipients = [{ id: null, email: testEmail }]
  } else {
    // Destinatarios base: todos los clientes con email que no se hayan dado de baja.
    const { data: customers, error } = await supabaseAdmin
      .from('customers')
      .select('id, email')
      .is('unsubscribed_at', null)
      .not('email', 'is', null)

    if (error) {
      console.error('Error leyendo clientes para newsletter:', error)
      return { error: error.message, sent: false }
    }

    // Deduplica y valida emails (conservando el id del cliente).
    const seen = new Set<string>()
    for (const c of (customers || []) as any[]) {
      const email = String(c?.email || '').trim().toLowerCase()
      if (!email || seen.has(email)) continue
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue
      seen.add(email)
      recipients.push({ id: c.id, email })
    }

    // Filtro "solo no enviados de la última campaña".
    if (audience === 'new') {
      const { data: lastCampaign } = await supabaseAdmin
        .from('newsletter_campaigns')
        .select('id')
        .order('created_at', { ascending: false })
        .limit(1)
      const lastId = lastCampaign?.[0]?.id
      if (lastId) {
        const { data: sentRows } = await supabaseAdmin
          .from('newsletter_recipients')
          .select('customer_id')
          .eq('campaign_id', lastId)
        const sentIds = new Set((sentRows || []).map(r => r.customer_id))
        recipients = recipients.filter(r => !sentIds.has(r.id))
      }
    }
  }

  if (recipients.length === 0) {
    return { error: 'No hay clientes a quienes enviar.', sent: false }
  }

  // Productos destacados (datos frescos + imagen principal).
  const productsById: Record<string, any> = {}
  if (productIds.length > 0) {
    const { data: prods, error: prodErr } = await supabaseAdmin
      .from('products')
      .select('id, name, slug, price, is_kit, product_images(url, is_primary, sort_order)')
      .in('id', productIds)
    if (prodErr) {
      console.error('Error leyendo productos para newsletter:', prodErr)
    } else {
      for (const p of (prods || []) as any[]) {
        const images = (p.product_images || []) as any[]
        const sorted = [...images].sort((a, b) => {
          if (!!a.is_primary !== !!b.is_primary) return a.is_primary ? -1 : 1
          return (a.sort_order ?? 0) - (b.sort_order ?? 0)
        })
        productsById[p.id] = {
          name: p.name,
          slug: p.slug,
          price: p.price,
          image: sorted[0]?.url || null,
          is_kit: p.is_kit,
        }
      }
    }
  }

  // Helpers de HTML.
  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const formatPrice = (n: any) =>
    `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  // Formato ligero en el mensaje: **negrita** y *cursiva*. Se escapa el HTML
  // primero y luego se convierten los marcadores, para no permitir etiquetas crudas.
  const formatInline = (line: string) =>
    escapeHtml(line)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')

  const introHtml = intro
    .split(/\r?\n/)
    .map(line => (line ? `<p style="margin:0 0 12px;">${formatInline(line)}</p>` : '<div style="height:10px;"></div>'))
    .join('')

  const heroHtml = heroImage
    ? `<div style="margin:0 0 20px;"><img src="${heroImage}" alt="" width="100%" style="display:block;width:100%;height:auto;border-radius:12px;" /></div>`
    : ''

  const cards = productIds
    .map(id => productsById[id])
    .filter(Boolean)

  let productsHtml = ''
  if (cards.length > 0) {
    const rows: string[] = []
    for (let i = 0; i < cards.length; i += 2) {
      const pair = cards.slice(i, i + 2)
      const cells = pair.map((p: any) => {
        const imgHtml = p.image
          ? `<img src="${p.image}" alt="${escapeHtml(p.name)}" width="100%" style="display:block;width:100%;height:auto;" />`
          : `<div style="height:120px;background:${BRAND.green.pale};"></div>`
        const link = `${BRAND.siteUrl}/product/${p.slug}`
        return `<td width="50%" valign="top" style="padding:8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${BRAND.earth.border};border-radius:12px;overflow:hidden;background:#ffffff;">
            <tr><td>${imgHtml}</td></tr>
            <tr><td style="padding:14px 16px;">
              <div style="font-family:Arial,sans-serif;font-size:14px;font-weight:bold;color:${BRAND.earth.dark};line-height:1.3;">${escapeHtml(p.name)}${p.is_kit ? ' <span style="font-size:10px;font-weight:bold;color:#b45309;background:#fef3c7;border:1px solid #fcd34d;padding:2px 6px;border-radius:6px;vertical-align:middle;">KIT</span>' : ''}</div>
              <div style="font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:${BRAND.green.base};margin-top:6px;">${formatPrice(p.price)}</div>
              <a href="${link}" target="_blank" rel="noopener" style="display:inline-block;margin-top:12px;background:${BRAND.green.base};color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:12px;font-weight:bold;padding:9px 16px;border-radius:999px;">Ver producto</a>
            </td></tr>
          </table>
        </td>`
      })
      if (cells.length === 1) cells.push('<td width="50%" style="padding:8px;"></td>')
      rows.push(`<tr>${cells.join('')}</tr>`)
    }
    productsHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;">${rows.join('')}</table>`
  }

  // Botón CTA estático (mismo para todos los destinatarios). Solo se renderiza
  // si la URL es http(s), para no permitir esquemas tipo javascript:.
  const ctaSafeUrl = /^https?:\/\//i.test(ctaUrl) ? ctaUrl : ''
  const ctaHtml = ctaLabel && ctaSafeUrl
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td align="center">
        <a href="${ctaSafeUrl}" target="_blank" rel="noopener" style="display:inline-block;background:${BRAND.green.base};color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;padding:13px 32px;border-radius:999px;">${escapeHtml(ctaLabel)}</a>
      </td></tr></table>`
    : ''

  const newsletterBody = `
    <div style="font-family:Arial,sans-serif;font-size:15px;color:${BRAND.earth.body};line-height:1.7;">
      ${heroHtml}
      ${introHtml}
      ${productsHtml}
      ${ctaHtml}
    </div>
  `

  const from = `${fromName} <${fromEmail}>`
  const unsubBase = `${BRAND.siteUrl}/api/newsletter/unsubscribe`
  const resend = new Resend(config.resendApiKey)

  const BATCH_SIZE = 100
  let sentCount = 0
  const errors: string[] = []
  const sentEmails: { id: string | null; email: string }[] = []

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const chunk = recipients.slice(i, i + BATCH_SIZE)

    const emails = chunk.map((r) => {
      const unsubLink = `${unsubBase}?email=${encodeURIComponent(r.email)}`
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
        to: r.email,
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
        // Con validación "strict", si el lote fue aceptado, todos los del chunk salieron.
        sentEmails.push(...chunk)
      }
    } catch (e: any) {
      errors.push(e?.message || String(e))
    }
  }

  if (sentCount === 0) {
    return { error: `No se pudo enviar: ${errors.join('; ')}`, sent: false }
  }

  // Registra la campaña y sus destinatarios (para filtro "no enviados" y Fase 2).
  // En modo prueba no se registra nada: no debe ensuciar el historial ni el
  // filtro "no enviados de la última campaña".
  let campaignId: string | null = null
  if (!isTest) {
    try {
      const { data: campaign, error: campErr } = await supabaseAdmin
        .from('newsletter_campaigns')
        .insert({
          subject,
          intro: intro || null,
          hero_image: heroImage || null,
          product_ids: productIds,
          status: 'sent',
          recipient_count: sentCount,
          sent_at: new Date().toISOString(),
        })
        .select('id')
        .single()

      if (campErr) throw campErr
      campaignId = campaign.id

      const recipientRows = sentEmails.map(r => ({
        campaign_id: campaignId,
        customer_id: r.id,
        email: r.email,
      }))
      const { error: recErr } = await supabaseAdmin.from('newsletter_recipients').insert(recipientRows)
      if (recErr) throw recErr
    } catch (e: any) {
      console.error('Error registrando campaña/destinatarios:', e)
      // El correo ya salió; devolvemos éxito con una advertencia de registro.
    }
  }

  return {
    sent: true,
    count: sentCount,
    total: recipients.length,
    campaignId,
    test: isTest,
    errors: errors.length ? errors : undefined,
  }
})
