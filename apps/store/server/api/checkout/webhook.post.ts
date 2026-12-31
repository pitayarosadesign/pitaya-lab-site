import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { Resend } from 'resend'
import { createHmac } from 'node:crypto'
import { createSkydropxAddressTemplate } from '../../utils/skydropx'
import { validatePostalCode } from '../../utils/postalCode'
import { createEnviaFulfillmentOrder, getEnviaFulfillmentWarehouseId } from '../../utils/enviaFulfillment'
import { awardPointsForOrder } from '../../utils/loyalty'
import { signLoyaltyToken } from '../../utils/loyaltyToken'

// Extrae una pista de tamaño ("125ml", "250ml", "450g", …) para emparejar items
// vendidos sin variante con la variante correcta cuando hay varias por tamaño.
function extractSizeHint(text: string): string | null {
  const m = (text || '').match(/(\d{2,4})\s*(ml|g|gr|l|oz|kg|cl)/i)
  if (!m) return null
  return `${m[1]}${m[2].toLowerCase().replace('gr', 'g')}`
}

// 🔏 Token firmado (HMAC) para enlazar reseñas verificadas desde el correo.
// Formato: base64url(payload).base64url(hmacSha256(payload)).
function signReviewToken(orderId: string, email: string, secret: string): string | null {
  if (!secret || !orderId) return null
  const payload = {
    order_id: orderId,
    email: (email || '').trim().toLowerCase(),
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 días
  }
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret).update(payloadB64).digest('base64url')
  return `${payloadB64}.${sig}`
}

const SITE_URL = 'https://www.pitayalab.com.mx'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  if (!config.stripeSecretKey || config.stripeSecretKey === 'sk_test_...') {
    return { error: 'Stripe no configurado' }
  }

  if (!config.stripeWebhookSecret || config.stripeWebhookSecret === 'whsec_...') {
    return { error: 'Webhook secret no configurado' }
  }

  const stripe = new Stripe(config.stripeSecretKey, {
    apiVersion: '2026-06-24.dahlia',
  })

  const resend = config.resendApiKey ? new Resend(config.resendApiKey) : null

  let supabaseAdmin: any = null
  try {
    supabaseAdmin = createClient(
      config.public.supabaseUrl,
      config.supabaseServiceKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    )
  } catch (e) {
    console.error('Error creando cliente Supabase:', e)
  }

  // Helper para enviar correo de confirmación
  async function sendConfirmationEmail(order: any) {
    if (!resend || !config.resendApiKey) {
      console.warn('Resend no configurado, no se envió correo')
      return
    }

    const itemsHtml = (order.items || []).map((item: any) =>
      `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">${item.name || 'Producto'}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:center;">${item.quantity || 1}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">$${( (item.price || 0) / 100 ).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
      </tr>`
    ).join('')

    // 🔗 Enlaces de reseña verificada (uno por producto comprado)
    const reviewToken = signReviewToken(order.id, order.customer_email, config.reviewTokenSecret)
    let reviewLinksHtml = ''
    const reviewableItems = (order.items || []).filter((i: any) => i?.id)
    if (reviewableItems.length && reviewToken) {
      const itemIds = reviewableItems.map((i: any) => i.id)
      const slugMap = new Map<string, string>()
      try {
        const { data: prods } = await supabaseAdmin.from('products').select('id, slug').in('id', itemIds)
        for (const p of prods || []) slugMap.set(p.id, p.slug)
      } catch (e) {
        console.warn('No se pudieron resolver slugs para reseñas:', e)
      }
      reviewLinksHtml = reviewableItems.map((i: any) => {
        const slug = slugMap.get(i.id)
        const tokenParam = `token=${encodeURIComponent(reviewToken)}`
        const href = slug
          ? `${SITE_URL}/product/${slug}#reseñas?producto_id=${encodeURIComponent(i.id)}&${tokenParam}`
          : `${SITE_URL}/resena?producto=${encodeURIComponent(i.name || '')}&producto_id=${encodeURIComponent(i.id)}&${tokenParam}`
        return `<a href="${href}" style="display:inline-block;background:#fff;border:1px solid #fdba74;color:#9a3412;text-decoration:none;font-size:13px;font-weight:bold;padding:8px 14px;border-radius:8px;margin:4px 4px 0 0;">⭐ Reseñar ${i.name}</a>`
      }).join('')
    }

    // ⭐ Enlace firmado al programa de puntos. Es la credencial del cliente en
    // /lealtad: así no necesita recordar ni escribir su número de pedido.
    const loyaltyToken = signLoyaltyToken(order.id, order.customer_email, config.loyaltyTokenSecret)
    const loyaltyLink = loyaltyToken
      ? `${SITE_URL}/lealtad?token=${encodeURIComponent(loyaltyToken)}`
      : ''

    try {
      const { error: sendError } = await resend.emails.send({
        from: 'PITAYA LAB <pedidos@pitayalab.com.mx>',
        to: order.customer_email,
        subject: `✅ Pedido confirmado - ${order.order_number} | PITAYA LAB`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
            <div style="text-align:center;padding:30px 0;background:linear-gradient(135deg,#1a3a2a,#0d2818);border-radius:16px 16px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:24px;">¡Gracias por tu compra! 🎉</h1>
              <p style="color:#a7d4b0;margin:8px 0 0;">PITAYA LAB</p>
            </div>
            <div style="background:#fff;padding:30px;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 16px 16px;">
              <p style="color:#374151;font-size:16px;margin:0 0 20px;">Hola <strong>${order.customer_name || 'Cliente'}</strong>,</p>
              <p style="color:#6b7280;font-size:14px;margin:0 0 20px;">Tu pedido <strong style="color:#1a3a2a;">${order.order_number}</strong> ha sido confirmado y lo estamos preparando con mucho cuidado.</p>

              <table style="width:100%;border-collapse:collapse;margin:20px 0;">
                <thead>
                  <tr style="background:#f9fafb;">
                    <th style="padding:10px;text-align:left;font-size:12px;color:#6b7280;text-transform:uppercase;">Producto</th>
                    <th style="padding:10px;text-align:center;font-size:12px;color:#6b7280;text-transform:uppercase;">Cant.</th>
                    <th style="padding:10px;text-align:right;font-size:12px;color:#6b7280;text-transform:uppercase;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
              </table>

              <div style="border-top:2px solid #1a3a2a;padding-top:15px;margin-top:15px;">
                <p style="margin:0;text-align:right;font-size:18px;font-weight:bold;color:#1a3a2a;">
                  Total: $${(order.total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </p>
              </div>

              <div style="background:#f0fdf4;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#166534;font-size:14px;margin:0 0 10px;">📦 ¿Qué sigue?</h3>
                <ol style="color:#374151;font-size:13px;margin:0;padding-left:20px;">
                  <li style="margin-bottom:5px;">Preparamos tu pedido (1-2 días hábiles)</li>
                  <li style="margin-bottom:5px;">Recibirás número de rastreo cuando sea enviado</li>
                  <li>Recibes tus productos PITAYA LAB ✨</li>
                </ol>
              </div>

              ${reviewLinksHtml ? `<div style="background:#fff7ed;border:1px solid #fdba74;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#9a3412;font-size:14px;margin:0 0 10px;">💬 ¿Cómo te fue con tu compra?</h3>
                <p style="color:#7c2d12;font-size:13px;margin:0 0 12px;">Tu opinión nos ayuda mucho. Reseña los productos que compraste:</p>
                ${reviewLinksHtml}
              </div>` : ''}

              ${loyaltyLink ? `<div style="background:#faf7f2;border:1px solid #e7ded2;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#1a3a2a;font-size:14px;margin:0 0 10px;">⭐ Tus puntos PITAYA</h3>
                <p style="color:#374151;font-size:13px;margin:0 0 12px;">Cada compra suma puntos que puedes cambiar por cupones exclusivos en tus siguientes pedidos.</p>
                <a href="${loyaltyLink}" style="display:inline-block;background:#1a3a2a;color:#fff;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 20px;border-radius:8px;">Ver mis puntos</a>
              </div>` : ''}

              <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#166534;font-size:14px;margin:0 0 10px;">🎨 ¿Tu pedido incluye personalización?</h3>
                <p style="color:#374151;font-size:13px;margin:0 0 12px;">
                  Continúa por WhatsApp para finalizar tipografía, color y diseño.
                </p>
                <a href="https://wa.me/523333856064?text=${encodeURIComponent('Hola 👋, mi pedido es ' + order.order_number + '. Quiero continuar con la personalización (tipografía, color y diseño).')}" style="display:inline-block;background:#16a34a;color:#fff;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 20px;border-radius:8px;">Continuar por WhatsApp</a>
              </div>

              <div style="background:#f9fafb;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#374151;font-size:14px;margin:0 0 10px;">🚚 Envío a:</h3>
                <p style="color:#6b7280;font-size:13px;margin:0;">
                  ${order.shipping_address?.street || ''} ${order.shipping_address?.district || ''}<br>
                  ${order.shipping_address?.city || ''} ${order.shipping_address?.state || ''}<br>
                  CP: ${order.shipping_address?.postalCode || order.shipping_address?.postal_code || ''}
                </p>
                ${order.shipping_address?.shipping_carrier ? `<p style="color:#6b7280;font-size:13px;margin:8px 0 0;"><strong>📍 Recoge cerca de ti:</strong> ${(order.shipping_address.shipping_carrier || '').replace(/^\w/, (c: string) => c.toUpperCase())}</p>` : ''}
              </div>

              ${order.notes ? `<div style="background:#fefce8;border:1px solid #fde68a;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#854d0e;font-size:14px;margin:0 0 8px;">🎁 Tu nota / dedicatoria</h3>
                <p style="color:#713f12;font-size:13px;margin:0;white-space:pre-line;">${order.notes}</p>
              </div>` : ''}

              <p style="color:#9ca3af;font-size:12px;text-align:center;margin:20px 0 0;">
                ¿Tienes dudas? Escríbenos a <a href="mailto:contacto@pitayalab.com.mx" style="color:#1a3a2a;">contacto@pitayalab.com.mx</a>
              </p>
            </div>
          </div>
        `,
      })
      if (sendError) {
        console.error('Error enviando correo (Resend):', sendError)
      } else {
        console.log(`✅ Correo enviado a ${order.customer_email} para orden ${order.order_number}`)
      }
    } catch (e) {
      console.error('Error enviando correo:', e)
    }
  }

  // 🔔 Helper para notificar al admin de un nuevo pedido
  async function sendAdminNotification(order: any) {
    if (!resend || !config.resendApiKey) {
      console.warn('Resend no configurado, no se envió notificación al admin')
      return
    }

    // Leer la config de correos de site_config (adminEmail configurado en el panel)
    let adminEmail: string | null = null
    try {
      const { data: emailConfig } = await supabaseAdmin
        .from('site_config')
        .select('value')
        .eq('key', 'email_config')
        .limit(1)
      adminEmail = emailConfig?.[0]?.value?.adminEmail || null
    } catch (e) {
      console.error('Error leyendo email_config:', e)
    }

    if (!adminEmail) {
      console.warn('adminEmail no configurado en site_config, no se envió notificación al admin')
      return
    }

    const itemsHtml = (order.items || []).map((item: any) =>
      `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">${item.name || 'Producto'}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:center;">${item.quantity || 1}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">$${((item.price || 0) / 100).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
      </tr>`
    ).join('')

    // Estado de validación del código postal (SEPOMEX)
    const validation = order.shipping_validation
    let validationHtml = ''
    if (validation) {
      if (validation.valid) {
        validationHtml = `<p style="color:#16a34a;font-size:12px;margin:8px 0 0;">✓ CP ${validation.cp} validado · ${validation.state}</p>`
      } else if (validation.state_mismatch) {
        validationHtml = `<p style="color:#b45309;font-size:12px;margin:8px 0 0;">⚠️ El CP ${validation.cp} pertenece a ${validation.state}, no a ${validation.selected_state}</p>`
      } else if (validation.invalid) {
        validationHtml = `<p style="color:#dc2626;font-size:12px;margin:8px 0 0;font-weight:bold;">⚠️ Código postal ${validation.cp || 'vacío'} no válido en México. Confirma el domicilio con el cliente.</p>`
      }
    }

    try {
      const { error: sendError } = await resend.emails.send({
        from: 'PITAYA LAB <pedidos@pitayalab.com.mx>',
        to: adminEmail,
        subject: `🛒 Nuevo pedido - ${order.order_number} | PITAYA LAB`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
            <div style="text-align:center;padding:30px 0;background:linear-gradient(135deg,#7c2d12,#431407);border-radius:16px 16px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:24px;">🛒 ¡Nuevo pedido recibido!</h1>
              <p style="color:#fdba74;margin:8px 0 0;">PITAYA LAB</p>
            </div>
            <div style="background:#fff;padding:30px;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 16px 16px;">
              <p style="color:#374151;font-size:16px;margin:0 0 20px;">
                Recibimos el pedido <strong style="color:#7c2d12;">${order.order_number}</strong> y requiere tu atención.
              </p>

              <div style="background:#f9fafb;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#374151;font-size:14px;margin:0 0 10px;">👤 Cliente</h3>
                <p style="color:#6b7280;font-size:13px;margin:0;">
                  <strong>Nombre:</strong> ${order.customer_name || 'No capturado'}<br>
                  <strong>Email:</strong> ${order.customer_email || 'No capturado'}<br>
                  <strong>Teléfono:</strong> ${order.customer_phone || 'No capturado'}
                </p>
              </div>

              <table style="width:100%;border-collapse:collapse;margin:20px 0;">
                <thead>
                  <tr style="background:#f9fafb;">
                    <th style="padding:10px;text-align:left;font-size:12px;color:#6b7280;text-transform:uppercase;">Producto</th>
                    <th style="padding:10px;text-align:center;font-size:12px;color:#6b7280;text-transform:uppercase;">Cant.</th>
                    <th style="padding:10px;text-align:right;font-size:12px;color:#6b7280;text-transform:uppercase;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
              </table>

              <div style="border-top:2px solid #7c2d12;padding-top:15px;margin-top:15px;">
                <p style="margin:0;text-align:right;font-size:18px;font-weight:bold;color:#7c2d12;">
                  Total: $${(order.total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </p>
              </div>

              <div style="background:#f9fafb;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#374151;font-size:14px;margin:0 0 10px;">🚚 Envío a:</h3>
                <p style="color:#6b7280;font-size:13px;margin:0;">
                  ${order.shipping_address?.street || '—'} ${order.shipping_address?.district || ''}<br>
                  ${order.shipping_address?.city || ''} ${order.shipping_address?.state || ''}<br>
                  CP: ${order.shipping_address?.postalCode || order.shipping_address?.postal_code || ''}
                </p>
                ${order.shipping_address?.shipping_carrier ? `<p style="color:#6b7280;font-size:13px;margin:8px 0 0;"><strong>📍 Recoge cerca de ti:</strong> ${(order.shipping_address.shipping_carrier || '').replace(/^\w/, (c: string) => c.toUpperCase())}</p>` : ''}
                ${validationHtml}
              </div>

              ${order.notes ? `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#075985;font-size:14px;margin:0 0 8px;">📝 Nota del cliente / 🎁 Regalo</h3>
                <p style="color:#0c4a6e;font-size:13px;margin:0;white-space:pre-line;">${order.notes}</p>
              </div>` : ''}

              <div style="background:#fff7ed;border:1px solid #fdba74;border-radius:12px;padding:20px;margin:20px 0;">
                <h3 style="color:#9a3412;font-size:14px;margin:0 0 8px;">📦 Genera la guía de envío</h3>
                <p style="color:#7c2d12;font-size:13px;margin:0;">
                  Entra a Skydropx y genera la guía con la paquetería que más te convenga. La dirección del cliente quedó guardada en tu libreta de direcciones de Skydropx.
                </p>
              </div>

              <p style="color:#9ca3af;font-size:12px;text-align:center;margin:20px 0 0;">
                Puedes ver el detalle del pedido en el panel de administración.
              </p>
            </div>
          </div>
        `,
      })
      if (sendError) {
        console.error('Error enviando notificación al admin (Resend):', sendError)
      } else {
        console.log(`✅ Notificación enviada al admin (${adminEmail}) para orden ${order.order_number}`)
      }
    } catch (e) {
      console.error('Error enviando notificación al admin:', e)
    }
  }

  // Helper para crear/actualizar el cliente en la tabla customers
  async function upsertCustomer(order: any) {
    if (!supabaseAdmin) return
    const email = order.customer_email
    if (!email || email === 'pendiente@checkout.com' || email === 'cliente@email.com') return

    const name = (order.customer_name || '').trim()
    const nameParts = name.split(' ')
    const first_name = nameParts[0] || ''
    const last_name = nameParts.slice(1).join(' ') || ''

    try {
      // Buscar si el cliente ya existe
      const { data: existing } = await supabaseAdmin
        .from('customers')
        .select('id, total_orders, total_spent')
        .eq('email', email)
        .limit(1)

      if (existing?.[0]) {
        // Actualizar cliente existente
        await supabaseAdmin
          .from('customers')
          .update({
            first_name: first_name || existing[0].first_name,
            last_name: last_name || existing[0].last_name,
            phone: order.customer_phone || existing[0].phone,
            shipping_address: order.shipping_address || existing[0].shipping_address,
            total_orders: (existing[0].total_orders || 0) + 1,
            total_spent: (existing[0].total_spent || 0) + (order.total || 0),
            last_order_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing[0].id)
      } else {
        // Crear nuevo cliente
        await supabaseAdmin
          .from('customers')
          .insert({
            email,
            first_name,
            last_name,
            phone: order.customer_phone || null,
            shipping_address: order.shipping_address || {},
            total_orders: 1,
            total_spent: order.total || 0,
            last_order_at: new Date().toISOString(),
          })
      }
    } catch (e) {
      console.error('Error upsertando cliente:', e)
    }
  }

  // 📍 Guardar la dirección del cliente en la libreta de Skydropx
  async function saveCustomerAddressToSkydropx(orderId: string, orderNumber: string, session: Stripe.Checkout.Session) {
    const shipping = session.shipping_details
    const metadata = session.metadata || {}

    const postal_code = shipping?.address?.postal_code || metadata.shipping_cp || ''
    const area_level1 = metadata.shipping_state || shipping?.address?.state || ''
    const area_level2 = metadata.shipping_city || shipping?.address?.city || ''
    const area_level3 = metadata.shipping_neighborhood || ''

    // Skydropx exige CP, estado y ciudad (la colonia es opcional)
    if (!postal_code || !area_level1 || !area_level2) {
      console.log(`ℹ️ Orden ${orderNumber}: dirección incompleta, no se guarda en Skydropx`)
      return null
    }

    const name = shipping?.name || session.customer_details?.name || 'Cliente'
    const street = [shipping?.address?.line1, shipping?.address?.line2].filter(Boolean).join(' ')
    const phone = shipping?.phone || getCustomerPhone(session) || ''
    const email = session.customer_details?.email || session.customer_email || ''
    const alias = `PITAYA - ${name}`.slice(0, 60)

    try {
      await createSkydropxAddressTemplate({
        alias,
        address: {
          name,
          street1: street || 'Dirección pendiente',
          postal_code,
          area_level1,
          area_level2,
          area_level3,
          phone: phone || '5210000000000',
          email: email || 'cliente@pendiente.com',
          reference: `Pedido ${orderNumber}`,
        },
      })

      await supabaseAdmin
        .from('orders')
        .update({
          admin_notes: `Dirección guardada en Skydropx (alias: ${alias})`,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)

      console.log(`✅ Dirección guardada en Skydropx para ${orderNumber}: ${alias}`)
      return alias
    } catch (e: any) {
      console.error(`⚠️ No se pudo guardar la dirección en Skydropx para ${orderNumber}:`, e?.message || e)
      return null
    }
  }

  // 📍 Validar el código postal contra SEPOMEX (local, sin APIs de pago)
  function validateShippingCp(session: Stripe.Checkout.Session) {
    const cp = (session.shipping_details?.address?.postal_code || session.metadata?.shipping_cp || '')
      .toString()
      .replace(/\D/g, '')
    const selectedState = session.metadata?.shipping_state || ''

    const result: any = { checked_at: new Date().toISOString(), cp, selected_state: selectedState }
    const v = validatePostalCode(cp)
    // Normaliza acentos/mayúsculas para comparar estados de fuentes distintas
    // (p. ej. "Ciudad de México" de SEPOMEX vs "Ciudad de Mexico" de Envía).
    const normState = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

    result.status = v.status
    result.exists = v.exists
    result.state = v.state || null
    result.state_mismatch = !!(v.exists && selectedState && v.state && normState(selectedState) !== normState(v.state))
    result.valid = v.exists && !result.state_mismatch
    result.invalid = !v.exists
    return result
  }

  // Construye la dirección de envío que se guarda en la orden, uniendo la
  // dirección que capturamos en el checkout (metadata) con la paquetería y
  // servicio de recogida (Recoge cerca de ti).
  function buildShippingAddress(session: Stripe.Checkout.Session, cpValidation: any) {
    let custom: any = {}
    try {
      custom = JSON.parse(session.metadata?.shipping_address || '{}') || {}
    } catch {
      // ignorar JSON inválido
    }
    return {
      ...(session.shipping_details || {}),
      ...custom,
      shipping_carrier: session.metadata?.shipping_carrier || '',
      shipping_service: session.metadata?.shipping_service || '',
      shipping_branch_code: session.metadata?.shipping_branch_code || '',
      shipping_branch_name: session.metadata?.shipping_branch_name || '',
      shipping_branch_address: session.metadata?.shipping_branch_address || '',
      neighborhood: session.metadata?.shipping_neighborhood || custom.neighborhood || '',
      cp_validation: cpValidation,
    }
  }

  // Nota del pedido + dedicatoria de regalo (visibles en el panel como "Nota del cliente")
  function buildOrderNotes(session: Stripe.Checkout.Session) {
    const note = session.metadata?.order_note || ''
    const isGift = session.metadata?.is_gift === '1'
    const gift = session.metadata?.gift_message || ''
    const coupon = session.metadata?.discount_code
      ? `🎟️ Cupón: ${session.metadata.discount_code} (−$${session.metadata.discount_amount || '0'})`
      : ''
    return [
      note,
      isGift && gift ? `🎁 ES UN REGALO — Dedicatoria: ${gift}` : (isGift ? '🎁 ES UN REGALO' : ''),
      coupon,
    ].filter(Boolean).join('\n') || null
  }

  // Teléfono del cliente: nuestro checkout lo captura (Stripe ya no lo pide)
  function getCustomerPhone(session: Stripe.Checkout.Session) {
    if (session.customer_details?.phone) return session.customer_details.phone
    try {
      const custom = JSON.parse(session.metadata?.shipping_address || '{}') || {}
      return custom.phone || null
    } catch {
      return null
    }
  }

  // ===== Envía Fulfillment =====
  // Códigos de estado de México (nombre normalizado → código) para la dirección.
  const MX_STATE_CODES: Record<string, string> = {
    aguascalientes: 'AG',
    'baja california': 'BC',
    'baja california sur': 'BCS',
    campeche: 'CAM',
    chiapas: 'CHP',
    chihuahua: 'CHH',
    'ciudad de mexico': 'CDMX',
    coahuila: 'COA',
    colima: 'COL',
    durango: 'DUR',
    'estado de mexico': 'MEX',
    guanajuato: 'GUA',
    guerrero: 'GRO',
    hidalgo: 'HID',
    jalisco: 'JAL',
    mexico: 'MEX',
    michoacan: 'MIC',
    morelos: 'MOR',
    nayarit: 'NAY',
    'nuevo leon': 'NL',
    oaxaca: 'OAX',
    puebla: 'PUE',
    queretaro: 'QRO',
    'quintana roo': 'QR',
    'san luis potosi': 'SLP',
    sinaloa: 'SIN',
    sonora: 'SON',
    tabasco: 'TAB',
    tamaulipas: 'TAM',
    tlaxcala: 'TLA',
    veracruz: 'VER',
    yucatan: 'YUC',
    zacatecas: 'ZAC',
  }

  function stateNameToCode(name: string): string {
    const norm = (name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    return MX_STATE_CODES[norm] || name || ''
  }

  function buildEnviaShippingAddress(session: Stripe.Checkout.Session, cpValidation: any) {
    const shipping = session.shipping_details || {}
    const addr = shipping.address || {}
    const meta = session.metadata || {}
    let custom: any = {}
    try {
      custom = JSON.parse(meta.shipping_address || '{}') || {}
    } catch {
      // ignorar JSON inválido
    }

    const name = (shipping.name || session.customer_details?.name || 'Cliente').trim()
    const parts = name.split(' ')
    const firstName = parts[0] || 'Cliente'
    const lastName = parts.slice(1).join(' ')
    const line1 = (addr.line1 || custom.address1 || custom.street1 || custom.street || '').trim()
    const line2 = (addr.line2 || custom.address2 || '').trim()
    const stateName = cpValidation?.state || meta.shipping_state || addr.state || ''

    return {
      firstName,
      lastName,
      address1: [line1, line2].filter(Boolean).join(' ') || 'Dirección pendiente',
      district: meta.shipping_neighborhood || custom.neighborhood || '',
      city: addr.city || meta.shipping_city || custom.city || '',
      state: { code: stateNameToCode(stateName), name: stateName },
      country: { code: 'MX', name: 'Mexico' },
      postalCode: (addr.postal_code || meta.shipping_cp || '').toString(),
      phone: (shipping.phone || custom.phone || getCustomerPhone(session) || '').toString(),
      references: (meta.order_note || '').slice(0, 100),
    }
  }

  // Descuenta la unidad vendida del stock vendible online (variante → el trigger
  // 042 recalcula products.stock). La fuente física (Jalisco vs CDMX) la decide
  // el operador después; por eso la orden queda en pending_fulfillment.
  async function decrementOnlineStock(orderNumber: string, items: any[]) {
    for (const item of items || []) {
      const qty = Math.max(1, Number(item?.quantity) || 1)

      if (item?.variantId) {
        const { data: v } = await supabaseAdmin
          .from('product_variants')
          .select('stock')
          .eq('id', item.variantId)
          .single()
        const next = Math.max(0, (Number(v?.stock) || 0) - qty)
        const { error } = await supabaseAdmin
          .from('product_variants')
          .update({ stock: next })
          .eq('id', item.variantId)
        if (error) {
          console.error(`[Shipping] Error descontando stock online (${orderNumber}, variante ${item.variantId}): ${error.message}`)
        }
        continue
      }

      const productId = item?.id || item?.product_id
      if (!productId) continue

      // Producto vendido sin variante: descuenta su variante espejo/única activa.
      const { data: pv } = await supabaseAdmin
        .from('product_variants')
        .select('id, sku')
        .eq('product_id', productId)
        .eq('is_active', true)
      const mirror = (pv || []).find((v: any) => v.sku && String(v.sku) === String(item.sku || ''))
        || (pv || [])[0]

      if (mirror) {
        const { data: v } = await supabaseAdmin
          .from('product_variants')
          .select('stock')
          .eq('id', mirror.id)
          .single()
        const next = Math.max(0, (Number(v?.stock) || 0) - qty)
        await supabaseAdmin.from('product_variants').update({ stock: next }).eq('id', mirror.id)
      } else {
        const { data: p } = await supabaseAdmin
          .from('products')
          .select('stock')
          .eq('id', productId)
          .single()
        const next = Math.max(0, (Number(p?.stock) || 0) - qty)
        await supabaseAdmin.from('products').update({ stock: next }).eq('id', productId)
      }
    }
  }

  // Crea la orden en Envía Fulfillment solo para los productos con `envia_variant_id`.
  // Los recuerdos (hechos a mano) no tienen variantId y se excluyen.
  async function createEnviaFulfillmentForOrder(
    orderId: string,
    orderNumber: string,
    items: any[],
    session: Stripe.Checkout.Session,
    cpValidation: any,
  ) {
    // Feature flag ENVIA_FULFILLMENT_ENABLED: en false se omite Envía y se
    // despacha local desde Jalisco (se marca local_pending y se descuenta stock).
    if (String(config.enviaFulfillmentEnabled || 'false') !== 'true') {
      const { data: existing } = await supabaseAdmin
        .from('orders')
        .select('fulfillment_status')
        .eq('id', orderId)
        .single()

      if (existing?.fulfillment_status === 'pending_fulfillment') {
        return null // ya procesado en un reintento previo del webhook
      }

      console.log(`[Shipping] Envia Fulfillment desactivado: orden ${orderNumber} marcada como pending_fulfillment`)

      await supabaseAdmin
        .from('orders')
        .update({ fulfillment_status: 'pending_fulfillment' })
        .eq('id', orderId)

      await decrementOnlineStock(orderNumber, items)
      return null
    }

    try {
      const list = items || []
      const productIds = [...new Set(list.filter(i => i.id && !i.variantId).map(i => i.id))]
      const variantIds = [...new Set(list.filter(i => i.variantId).map(i => i.variantId))]

      const variantMap = new Map<string, number | null>()
      if (productIds.length) {
        const { data } = await supabaseAdmin.from('products').select('id, envia_variant_id').in('id', productIds)
        for (const p of data || []) variantMap.set(p.id, p.envia_variant_id)
      }
      if (variantIds.length) {
        const { data } = await supabaseAdmin.from('product_variants').select('id, envia_variant_id').in('id', variantIds)
        for (const v of data || []) variantMap.set(v.id, v.envia_variant_id)
      }

      // Items vendidos sin variante (variantId null) cuyo envia_variant_id vive
      // en la variante y no en el producto: resuelve la variante activa correcta.
      const productVariantMap = new Map<string, number | null>()
      const withoutVariant = productIds.filter(pid => !variantMap.get(pid))
      if (withoutVariant.length) {
        const { data: variants } = await supabaseAdmin
          .from('product_variants')
          .select('id, sku, name, product_id, envia_variant_id')
          .in('product_id', withoutVariant)
          .eq('is_active', true)

        const byProduct = new Map<string, any[]>()
        for (const v of variants || []) {
          if (!v.envia_variant_id) continue
          byProduct.set(v.product_id, [...(byProduct.get(v.product_id) || []), v])
        }

        for (const item of list) {
          if (item.variantId || !item.id) continue
          if (variantMap.get(item.id)) continue // ya mapeado a nivel producto
          const candidates = byProduct.get(item.id) || []
          if (candidates.length === 1) {
            productVariantMap.set(item.id, candidates[0].envia_variant_id)
          } else if (candidates.length > 1) {
            const hint = extractSizeHint(item.name)
            const match = hint
              ? candidates.find(v => extractSizeHint(`${v.name || ''} ${v.sku || ''}`) === hint)
              : null
            if (match) productVariantMap.set(item.id, match.envia_variant_id)
          }
        }
      }

      const skipped: string[] = []
      const products: any[] = []
      for (const item of list) {
        const key = item.variantId || item.id
        const enviaVariantId = variantMap.get(key) ?? productVariantMap.get(item.id)
        if (!enviaVariantId) {
          skipped.push(item.name || key)
          continue
        }
        products.push({
          variantId: enviaVariantId,
          quantity: Number(item.quantity) || 1,
          price: Number(((Number(item.price) || 0) / 100).toFixed(2)),
          discount: 0,
        })
      }

      if (skipped.length) {
        console.warn(`⚠️ Orden ${orderNumber}: items sin envia_variant_id omitidos → ${skipped.join(' | ')}`)
      }

      if (products.length === 0) {
        console.log(`ℹ️ Orden ${orderNumber}: sin productos de fulfillment, no se envía a Envía`)
        return null
      }

      // Método de envío hacia Envía: "ocurre" cuando el cliente eligió
      // recoger cerca de ti, "standard" para envío a domicilio.
      const shippingCarrier = (session.metadata?.shipping_carrier || '').trim()
      const shippingService = (session.metadata?.shipping_service || '').trim()
      const branchInfo = [
        (session.metadata?.shipping_branch_code || '').trim(),
        (session.metadata?.shipping_branch_name || '').trim(),
        (session.metadata?.shipping_branch_address || '').trim(),
      ].filter(Boolean).join(' · ')
      const isPickup = !!shippingCarrier || /recoge/i.test(session.metadata?.shipping_method || '')
      const enviaComments = isPickup
        ? `RECOGE CERCA DE TI: ${[shippingCarrier, shippingService, branchInfo].filter(Boolean).join(' · ') || session.metadata?.shipping_method || 'Paquetería por confirmar'}`.trim()
        : ''

      const payload: any = {
        warehouseId: Number(await getEnviaFulfillmentWarehouseId()),
        orderIdentifier: orderNumber,
        ecommerceStatus: 'paid',
        total: Number(products.reduce((s, p) => s + p.price * p.quantity, 0).toFixed(2)),
        currency: 'MXN',
        email: session.customer_details?.email || session.customer_email || '',
        products,
        shippingMethod: isPickup ? 'ocurre' : 'standard',
        comments: enviaComments,
        shippingAddress: buildEnviaShippingAddress(session, cpValidation),
      }
      const shopId = config.enviaFulfillmentShopId
      if (shopId) payload.shopId = Number(shopId)

      const res = await createEnviaFulfillmentOrder(payload)
      const created = Array.isArray(res) ? res[0] : res
      const enviaOrderId = created?.orderId || created?.id || created?.identifier || null

      const note = enviaOrderId
        ? `Envía Fulfillment: orden ${enviaOrderId} creada`
        : `Envía Fulfillment: orden creada (${JSON.stringify(res).slice(0, 120)})`

      const { data: current } = await supabaseAdmin.from('orders').select('admin_notes').eq('id', orderId).single()
      const merged = current?.admin_notes ? `${current.admin_notes}\n${note}` : note
      await supabaseAdmin.from('orders').update({ admin_notes: merged }).eq('id', orderId)

      console.log(`✅ Orden ${orderNumber} enviada a Envía Fulfillment (id ${enviaOrderId || 'n/d'})`)
      return enviaOrderId
    } catch (e: any) {
      console.error(`❌ Error creando orden en Envía Fulfillment (${orderNumber}):`, e?.message || e)
      const note = `Envía Fulfillment ERROR: ${(e?.message || e || '').toString().slice(0, 200)}`
      try {
        const { data: current } = await supabaseAdmin.from('orders').select('admin_notes').eq('id', orderId).single()
        const merged = current?.admin_notes ? `${current.admin_notes}\n${note}` : note
        await supabaseAdmin.from('orders').update({ admin_notes: merged }).eq('id', orderId)
      } catch {
        // ignorar si no se pudo anotar el error
      }
      return null
    }
  }

  try {
    const signature = event.node.req.headers['stripe-signature']

    if (!signature) {
      console.error('No se recibió cabecera stripe-signature')
      throw createError({ statusCode: 400, message: 'Falta cabecera stripe-signature' })
    }

    // ✅ Leer el RAW BODY UNA SOLA VEZ → es la fuente de verdad para la firma
    // ⚠️ No usar readBody() aquí: consumiría el stream y rompería readRawBody()
    let rawBody: string | undefined
    try {
      rawBody = await readRawBody(event)
    } catch (e: any) {
      console.error('Error leyendo raw body:', e?.message)
      throw createError({ statusCode: 400, message: `Error leyendo body: ${e?.message}` })
    }

    if (!rawBody) {
      console.error('Body vacío en webhook de Stripe')
      throw createError({ statusCode: 400, message: 'Body vacío' })
    }

    // ✅ Validar firma webhook usando EL RAW BODY (tal cual lo recibió Stripe)
    let webhookEvent: Stripe.Event
    try {
      webhookEvent = stripe.webhooks.constructEvent(
        rawBody,
        signature as string,
        config.stripeWebhookSecret
      )
    } catch (err: any) {
      console.error('Error verificando webhook:', err?.message)
      throw createError({ statusCode: 400, message: `Error de firma: ${err?.message}` })
    }

    // ⚠️ Usar webhookEvent.data.object → ya viene parseado por Stripe
    const eventData = webhookEvent

    switch (eventData.type) {
      case 'checkout.session.completed': {
        const session = webhookEvent.data.object as Stripe.Checkout.Session

        // Buscar orden por session_id
        const { data: orders } = await supabaseAdmin
          .from('orders')
          .select('*')
          .eq('stripe_session_id', session.id)
          .limit(1)

        const order = orders?.[0]

        // Id de la orden pagada (para deduplicar el registro de uso del cupón).
        let paidOrderId: string | null = null

        if (order) {
          paidOrderId = order.id

          // 📍 Validar código postal contra SEPOMEX (una sola vez; en reintentos se reutiliza)
          const cpValidation = order.shipping_address?.cp_validation || validateShippingCp(session)

          // Actualizar orden como pagada
          const updatePayload: any = {
            status: 'confirmed',
            payment_status: 'paid',
            stripe_payment_intent_id: (session.payment_intent as string) || order.stripe_payment_intent_id,
            customer_email: session.customer_details?.email || order.customer_email,
            customer_name: session.customer_details?.name || order.customer_name,
            customer_phone: getCustomerPhone(session),
            shipping_cost: session.total_details?.amount_shipping ? session.total_details.amount_shipping / 100 : 0,
            shipping_method: session.metadata?.shipping_method || order.shipping_method || null,
            shipping_address: buildShippingAddress(session, cpValidation),
            paid_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
          if (cpValidation.invalid) {
            updatePayload.admin_notes = '⚠️ Código postal no válido — confirma el domicilio con el cliente'
          }

          const { error: updateError } = await supabaseAdmin
            .from('orders')
            .update(updatePayload)
            .eq('id', order.id)

          if (updateError) {
            console.error('Error actualizando orden:', updateError.message)
            throw createError({ statusCode: 500, message: `Error actualizando orden: ${updateError.message}` })
          }

          console.log(`✅ Orden ${order.order_number} pagada con éxito`)

          // 📍 Crear orden en Envía Fulfillment (idempotente: solo si no se creó antes)
          if (!order.admin_notes?.includes('Envía Fulfillment') && cpValidation.valid) {
            await createEnviaFulfillmentForOrder(order.id, order.order_number, order.items || [], session, cpValidation)
          }

          // 📍 Guardar dirección en Skydropx solo si el CP es válido (evita duplicados en reintentos)
          if (!order.admin_notes?.includes('Skydropx')) {
            if (!cpValidation.invalid) {
              await saveCustomerAddressToSkydropx(order.id, order.order_number, session)
            } else {
              console.warn(`⚠️ Orden ${order.order_number}: CP no válido, no se guarda en Skydropx`)
            }
          }

          // Crear/actualizar el cliente en la tabla customers
          await upsertCustomer({
            customer_email: session.customer_details?.email || order.customer_email,
            customer_name: session.customer_details?.name || order.customer_name,
            customer_phone: getCustomerPhone(session),
            shipping_address: session.shipping_details || order.shipping_address,
            total: session.amount_total ? session.amount_total / 100 : order.total,
          })

          // Parsear items con seguridad (evitar romper el webhook si JSON es inválido)
          let itemsForEmail = order.items || []
          if (session.metadata?.items_json) {
            try {
              itemsForEmail = JSON.parse(session.metadata.items_json)
            } catch {
              // ignorar si no es JSON válido
            }
          }

          // Enviar correo de confirmación (nunca debe detener el 2xx si falla)
          await sendConfirmationEmail({
            ...order,
            customer_email: session.customer_details?.email || order.customer_email,
            customer_name: session.customer_details?.name || order.customer_name,
            shipping_address: buildShippingAddress(session, cpValidation),
            total: session.amount_total ? session.amount_total / 100 : order.total,
            items: itemsForEmail,
            notes: buildOrderNotes(session) || order.notes,
          })

          // 🔔 Notificar al admin del pedido
          await sendAdminNotification({
            order_number: order.order_number,
            customer_email: session.customer_details?.email || order.customer_email,
            customer_name: session.customer_details?.name || order.customer_name,
            customer_phone: getCustomerPhone(session),
            shipping_address: buildShippingAddress(session, cpValidation),
            shipping_validation: cpValidation,
            total: session.amount_total ? session.amount_total / 100 : order.total,
            items: itemsForEmail,
            notes: buildOrderNotes(session) || order.notes,
          })
        } else {
          // Crear nueva orden si no existe
          let items = []
          if (session.metadata?.items_json) {
            try {
              items = JSON.parse(session.metadata.items_json)
            } catch {
              // ignorar si no es JSON válido
            }
          }

          // Número de orden atómico (PIT-XXXX) desde una secuencia de Postgres.
          // Antes se leía el último pedido y se sumaba 1: dos checkouts
          // simultáneos podían calcular el mismo número y chocar contra el
          // UNIQUE de order_number.
          const { data: nextOrderNumber, error: nextNumberError } = await supabaseAdmin
            .rpc('next_order_number')

          if (nextNumberError || !nextOrderNumber) {
            console.error('Error generando número de orden:', nextNumberError?.message)
            throw createError({ statusCode: 500, message: 'Error generando número de orden' })
          }
          const orderNumber = String(nextOrderNumber)

          // 📍 Validar código postal contra SEPOMEX antes de registrar la orden
          const cpValidation = validateShippingCp(session)

          const insertPayload: any = {
            order_number: orderNumber,
            customer_email: session.customer_details?.email || 'cliente@email.com',
            customer_name: session.customer_details?.name || 'Cliente',
            customer_phone: getCustomerPhone(session),
            status: 'confirmed',
            payment_status: 'paid',
            stripe_session_id: session.id,
            stripe_payment_intent_id: session.payment_intent as string,
            items: items,
            subtotal: session.amount_subtotal ? session.amount_subtotal / 100 : 0,
            total: session.amount_total ? session.amount_total / 100 : 0,
            shipping_cost: session.total_details?.amount_shipping ? session.total_details.amount_shipping / 100 : 0,
            shipping_method: session.metadata?.shipping_method || null,
            shipping_address: buildShippingAddress(session, cpValidation),
            notes: buildOrderNotes(session),
            paid_at: new Date().toISOString(),
          }
          if (cpValidation.invalid) {
            insertPayload.admin_notes = '⚠️ Código postal no válido — confirma el domicilio con el cliente'
          }

          const { data: newOrder, error: insertError } = await supabaseAdmin
            .from('orders')
            .insert(insertPayload)
            .select('id')
            .single()

          if (insertError) {
            console.error('Error creando orden:', insertError.message)
            throw createError({ statusCode: 500, message: `Error creando orden: ${insertError.message}` })
          }

          if (newOrder?.id) {
            paidOrderId = newOrder.id
          }

          // 📍 Crear orden en Envía Fulfillment (solo productos con variantId)
          if (newOrder?.id && cpValidation.valid) {
            await createEnviaFulfillmentForOrder(newOrder.id, orderNumber, items, session, cpValidation)
          }

          // 📍 Guardar dirección en Skydropx solo si el CP es válido
          if (newOrder?.id) {
            if (!cpValidation.invalid) {
              await saveCustomerAddressToSkydropx(newOrder.id, orderNumber, session)
            } else {
              console.warn(`⚠️ Orden ${orderNumber}: CP no válido, no se guarda en Skydropx`)
            }
          }

          // Crear/actualizar el cliente en la tabla customers
          await upsertCustomer({
            customer_email: session.customer_details?.email || 'cliente@email.com',
            customer_name: session.customer_details?.name || 'Cliente',
            customer_phone: getCustomerPhone(session),
            shipping_address: session.shipping_details || {},
            total: session.amount_total ? session.amount_total / 100 : 0,
          })

          // Enviar correo de confirmación
          await sendConfirmationEmail({
            id: newOrder.id,
            order_number: orderNumber,
            customer_email: session.customer_details?.email || 'cliente@email.com',
            customer_name: session.customer_details?.name || 'Cliente',
            shipping_address: buildShippingAddress(session, cpValidation),
            total: session.amount_total ? session.amount_total / 100 : 0,
            items: items,
            notes: buildOrderNotes(session),
          })

          // 🔔 Notificar al admin del pedido
          await sendAdminNotification({
            order_number: orderNumber,
            customer_email: session.customer_details?.email || 'cliente@email.com',
            customer_name: session.customer_details?.name || 'Cliente',
            customer_phone: getCustomerPhone(session),
            shipping_address: buildShippingAddress(session, cpValidation),
            shipping_validation: cpValidation,
            total: session.amount_total ? session.amount_total / 100 : 0,
            items: items,
            notes: buildOrderNotes(session),
          })
        }

        // 🎟️ Registrar uso del cupón (solo al concretarse el pago).
        // Idempotente: (coupon_id, order_id) es único, así que los reintentos
        // del webhook no cuentan dos veces el mismo pedido.
        try {
          const couponCode = session.metadata?.discount_code || null
          if (couponCode && paidOrderId) {
            const { data: usedCoupon } = await supabaseAdmin
              .from('coupons')
              .select('id')
              .eq('code', String(couponCode).trim().toUpperCase())
              .maybeSingle()

            if (usedCoupon?.id) {
              const email = String(session.customer_details?.email || '').trim().toLowerCase()
              if (email) {
                const { data: existingUsage } = await supabaseAdmin
                  .from('coupon_usages')
                  .select('id')
                  .eq('coupon_id', usedCoupon.id)
                  .eq('order_id', paidOrderId)
                  .limit(1)

                if (!existingUsage?.length) {
                  await supabaseAdmin
                    .from('coupon_usages')
                    .insert({ coupon_id: usedCoupon.id, customer_email: email, order_id: paidOrderId })
                  await supabaseAdmin.rpc('increment_coupon_usage_count', { p_coupon_id: usedCoupon.id })
                }
              }
            }
          }
        } catch (e: any) {
          console.warn('No se pudo registrar el uso del cupón:', e?.message)
        }

        // ⭐ Lealtad: otorga puntos por el pedido pagado (idempotente por
        // order_id, así los reintentos de Stripe no duplican los puntos).
        try {
          const loyaltyEmail = session.customer_details?.email || ''
          if (paidOrderId && loyaltyEmail) {
            const result = await awardPointsForOrder(supabaseAdmin, {
              orderId: paidOrderId,
              email: loyaltyEmail,
              total: session.amount_total ? session.amount_total / 100 : 0,
            })
            if (result.awarded > 0) {
              console.log(`⭐ Lealtad: +${result.awarded} puntos para ${loyaltyEmail} (saldo ${result.balance})`)
            }
          }
        } catch (e: any) {
          console.warn('No se pudieron otorgar los puntos de lealtad:', e?.message)
        }

        // 🛒 Marcar el carrito de esta sesión como convertido (ya pagó).
        try {
          await supabaseAdmin
            .from('abandoned_carts')
            .update({ status: 'converted', updated_at: new Date().toISOString() })
            .eq('stripe_session_id', session.id)

          // Cerrar los carritos previos del mismo cliente: si retomó la compra
          // en otra sesión, los viejos (open/expired) quedan como superseded.
          const buyerEmail = String(session.customer_details?.email || '').trim().toLowerCase()
          if (buyerEmail) {
            await supabaseAdmin
              .from('abandoned_carts')
              .update({ status: 'superseded', updated_at: new Date().toISOString() })
              .ilike('customer_email', buyerEmail)
              .in('status', ['open', 'expired'])
              .or(`stripe_session_id.is.null,stripe_session_id.neq.${session.id}`)
          }
        } catch (e: any) {
          console.warn('No se pudo actualizar carrito abandonado:', e?.message)
        }

        break
      }

      case 'checkout.session.expired': {
        const expiredSession = webhookEvent.data.object as Stripe.Checkout.Session

        const { data: expiredOrders } = await supabaseAdmin
          .from('orders')
          .select('*')
          .eq('stripe_session_id', expiredSession.id)
          .limit(1)

        if (expiredOrders?.[0]) {
          await supabaseAdmin
            .from('orders')
            .update({
              status: 'cancelled',
              updated_at: new Date().toISOString(),
            })
            .eq('id', expiredOrders[0].id)
        }

        // 🛒 Resolver el carrito abandonado de la sesión expirada.
        try {
          const { data: expiredCart } = await supabaseAdmin
            .from('abandoned_carts')
            .select('id, status, customer_email, created_at')
            .eq('stripe_session_id', expiredSession.id)
            .maybeSingle()

          // Solo actuamos si sigue abierto: si ya fue convertido o superseded
          // (compró en esta u otra sesión) no lo regresamos a expired.
          if (expiredCart && expiredCart.status === 'open') {
            let nextStatus = 'expired'

            // Si el mismo cliente ya tiene una orden pagada posterior a la
            // creación de esta sesión, retomó la compra → superseded.
            const email = String(expiredCart.customer_email || '').trim().toLowerCase()
            if (email) {
              const { data: paidOrders } = await supabaseAdmin
                .from('orders')
                .select('id')
                .eq('payment_status', 'paid')
                .ilike('customer_email', email)
                .gt('created_at', expiredCart.created_at)
                .limit(1)
              if (paidOrders && paidOrders.length > 0) nextStatus = 'superseded'
            }

            await supabaseAdmin
              .from('abandoned_carts')
              .update({ status: nextStatus, updated_at: new Date().toISOString() })
              .eq('id', expiredCart.id)
          }
        } catch (e: any) {
          console.warn('No se pudo marcar carrito abandonado como expirado:', e?.message)
        }

        break
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = webhookEvent.data.object as Stripe.PaymentIntent

        const { data: failedOrders } = await supabaseAdmin
          .from('orders')
          .select('*')
          .eq('stripe_payment_intent_id', paymentIntent.id)
          .limit(1)

        if (failedOrders?.[0]) {
          await supabaseAdmin
            .from('orders')
            .update({
              payment_status: 'failed',
              updated_at: new Date().toISOString(),
            })
            .eq('id', failedOrders[0].id)
        }
        break
      }

      case 'charge.refunded': {
        // 💸 Stripe reembolsó el cargo → marcar la orden como reembolsada
        const charge = webhookEvent.data.object as Stripe.Charge
        const paymentIntentId = charge.payment_intent as string

        if (paymentIntentId) {
          const { data: refundedOrders } = await supabaseAdmin
            .from('orders')
            .select('*')
            .eq('stripe_payment_intent_id', paymentIntentId)
            .limit(1)

          if (refundedOrders?.[0]) {
            await supabaseAdmin
              .from('orders')
              .update({
                payment_status: 'refunded',
                status: 'refunded',
                updated_at: new Date().toISOString(),
              })
              .eq('id', refundedOrders[0].id)
            console.log(`💸 Orden ${refundedOrders[0].order_number} reembolsada`)
          }
        }
        break
      }

      case 'payment_intent.canceled': {
        // ❌ El pago se canceló después de completarse → marcar la orden como cancelada
        const paymentIntent = webhookEvent.data.object as Stripe.PaymentIntent

        const { data: canceledOrders } = await supabaseAdmin
          .from('orders')
          .select('*')
          .eq('stripe_payment_intent_id', paymentIntent.id)
          .limit(1)

        if (canceledOrders?.[0]) {
          await supabaseAdmin
            .from('orders')
            .update({
              status: 'cancelled',
              payment_status: 'failed',
              updated_at: new Date().toISOString(),
            })
            .eq('id', canceledOrders[0].id)
          console.log(`❌ Orden ${canceledOrders[0].order_number} cancelada`)
        }
        break
      }
    }

    return { received: true }
  } catch (e: any) {
    // 🔧 Errores de Stripe (firma inválida) → devolver 400 para que Stripe no reintente
    if (e.statusCode === 400) {
      throw e
    }

    // Cualquier otro error: loguear y devolver 500 para que Stripe reintente
    console.error('Error en webhook:', e)
    throw createError({ statusCode: 500, message: e.message || 'Error interno del webhook' })
  }
})
