import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { findValidCoupon, computeDiscount } from '../../utils/coupons'
import { upsertAbandonedCart } from '../../utils/upsertAbandonedCart'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)

  // Validar que Stripe esté configurado
  if (!config.stripeSecretKey || config.stripeSecretKey === 'sk_test_...') {
    return {
      error: 'Stripe no está configurado. Por favor configura las claves en el .env',
      fallback: true,
    }
  }

  const stripe = new Stripe(config.stripeSecretKey, {
    apiVersion: '2026-06-24.dahlia',
  })

  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  try {
    const { items, successUrl, cancelUrl, customerEmail, clientToken, shippingCost, shippingLabel, shippingMethod, shippingCarrier, shippingService, shippingAddress, shippingBranchCode, shippingBranchName, shippingBranchAddress, orderNote, isGift, giftMessage, couponCode } = body

    if (!items || items.length === 0) {
      throw createError({ statusCode: 400, message: 'El carrito está vacío' })
    }

    // Validar el email del cliente antes de crear la sesión: Stripe lo rechaza
    // con un error poco claro si es inválido (ej. "test@").
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(customerEmail).trim())) {
      throw createError({ statusCode: 400, message: 'Ingresa un correo electrónico válido' })
    }

    // Validar stock real en Supabase antes de crear la sesión de Stripe.
    // Los ítems bajo pedido (recuerdos, backorder) no tienen límite de stock.
    const stockItems = items.filter((i: any) => !i.backorder)
    if (stockItems.length > 0) {
      // item.id SIEMPRE es el id del producto (aunque el ítem traiga variante),
      // para poder usar el stock del producto como fallback si la variante ya
      // no existe (p. ej. se regeneró al editar el producto en el admin).
      const productIds = [...new Set(stockItems.map((i: any) => i.id).filter(Boolean))]
      const variantIds = [...new Set(stockItems.filter((i: any) => i.variantId).map((i: any) => i.variantId))]

      const stockMap = new Map<string, { name?: string; stock: number; productId?: string }>()

      if (productIds.length) {
        const { data: prodRows } = await supabaseAdmin
          .from('products')
          .select('id, name, stock')
          .in('id', productIds)
        for (const p of prodRows || []) stockMap.set(`p:${p.id}`, p)
      }
      if (variantIds.length) {
        const { data: varRows } = await supabaseAdmin
          .from('product_variants')
          .select('id, name, stock, product_id')
          .in('id', variantIds)
        for (const v of varRows || []) stockMap.set(`v:${v.id}`, { ...v, productId: v.product_id })
      }

      // Stock de kits virtuales (desde componentes) para validarlos correctamente.
      const allProductIds = [...new Set([
        ...productIds,
        ...Array.from(stockMap.values()).map(r => r.productId).filter(Boolean),
      ])]
      const kitStockMap = await getKitStockMap(supabaseAdmin, allProductIds)

      for (const item of stockItems) {
        const row: any = item.variantId
          ? stockMap.get(`v:${item.variantId}`)
          : stockMap.get(`p:${item.id}`)
        const productRow: any = stockMap.get(`p:${item.id}`)
        const productId = item.variantId ? (row?.productId || item.id) : item.id
        const kit = kitStockMap.get(productId)
        // Si la variante ya no existe en la BD (id viejo tras editar el
        // producto), validar contra el stock del producto en lugar de bloquear.
        const available = kit ? kit.stock : (row ? (Number(row.stock) || 0) : (productRow ? (Number(productRow.stock) || 0) : 0))
        if (Number(item.quantity) > available) {
          const name = row?.name || productRow?.name || item.name
          throw createError({
            statusCode: 400,
            message: `Stock insuficiente para "${name}": solo quedan ${available} disponibles.`,
          })
        }
      }
    }

    // Rango de días hábiles de entrega para la descripción del envío en Stripe.
    // Se lee de site_config (clave delivery_estimates, la misma que usa el carrito)
    // para que el texto del checkout sea consistente con la tienda.
    let deliveryTotalMin = 3
    let deliveryTotalMax = 5
    try {
      const { data: deliveryCfg, error: deliveryErr } = await supabaseAdmin
        .from('site_config')
        .select('value')
        .eq('key', 'delivery_estimates')
        .maybeSingle()
      if (!deliveryErr && deliveryCfg?.value) {
        const v = deliveryCfg.value
        const prepMin = typeof v.prepDaysMin === 'number' ? v.prepDaysMin : 1
        const prepMax = typeof v.prepDaysMax === 'number' ? v.prepDaysMax : 2
        const trMin = typeof v.transitDaysMin === 'number' ? v.transitDaysMin : 2
        const trMax = typeof v.transitDaysMax === 'number' ? v.transitDaysMax : 3
        deliveryTotalMin = prepMin + trMin
        deliveryTotalMax = prepMax + trMax
      }
    } catch (e) {
      // fallback silencioso a 3-5 días hábiles
    }

    // Crear line items para Stripe
    const lineItems = items.map(item => ({
      price_data: {
        currency: 'mxn',
        product_data: {
          name: item.name,
          description: item.description || undefined,
          images: item.image ? [item.image] : undefined,
          metadata: {
            product_id: item.id || '',
          },
        },
        unit_amount: item.price, // ya viene en centavos
      },
      quantity: item.quantity,
    }))

    // Recalcular el costo de envío en el servidor (no confiar en el cliente).
    // Los precios de los items vienen en centavos; convertimos a pesos para
    // comparar contra los umbrales de site_config.shipping.
    const subtotalMxn = items.reduce((acc, i) => acc + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0) / 100
    let finalShippingCost = 0
    try {
      const { data: shipCfg } = await supabaseAdmin
        .from('site_config')
        .select('value')
        .eq('key', 'shipping')
        .maybeSingle()
      const freeMin = typeof shipCfg?.value?.free_shipping_min === 'number' ? shipCfg.value.free_shipping_min : 695
      const shipFee = typeof shipCfg?.value?.shipping_fee === 'number' ? shipCfg.value.shipping_fee : 99
      const pointPostFreeMin = typeof shipCfg?.value?.point_post_free_min === 'number' ? shipCfg.value.point_post_free_min : 399

      const isPickup = String(shippingMethod) === 'pickup'
      if (isPickup) {
        // Recoge cerca de ti: gratis desde point_post_free_min; debajo se cobra
        // la tarifa "ocurre" cotizada por Envía que manda el cliente (shippingCost).
        if (subtotalMxn >= pointPostFreeMin) {
          finalShippingCost = 0
        } else {
          finalShippingCost = Math.max(0, Number(shippingCost) || 0)
        }
      } else if (subtotalMxn < freeMin) {
        finalShippingCost = shipFee
      }
    } catch (e) {
      // Si no podemos leer la config, no agregamos costo (el webhook valida el
      // total contra Stripe y la orden se crea solo al confirmar el pago).
      finalShippingCost = 0
    }

    // 🎟️ Cupón opcional: validar y calcular el descuento en el servidor.
    let discountAmount = 0
    let discountCode: string | null = null
    let discountType: string | null = null
    let discountValue = 0
    try {
      const coupon = await findValidCoupon(
        supabaseAdmin,
        couponCode,
        subtotalMxn,
        customerEmail,
        shippingAddress?.phone || null
      )
      if (coupon) {
        discountCode = coupon.code
        discountType = coupon.discount_type
        discountValue = Number(coupon.discount_value) || 0
        discountAmount = computeDiscount(coupon, subtotalMxn, finalShippingCost)
        // Envío gratis: equivale a quitar el costo de envío, no requiere cupón en Stripe.
        if (coupon.discount_type === 'free_shipping' && finalShippingCost > 0) {
          finalShippingCost = 0
        }
      }
    } catch (e: any) {
      console.warn('No se pudo validar el cupón:', e?.message)
    }

    // Agregar costo de envío si aplica
    if (finalShippingCost > 0) {
      const shipLabel = shippingLabel || 'Envío estándar'
      lineItems.push({
        price_data: {
          currency: 'mxn',
          product_data: {
            name: shipLabel,
            description: `Costo de envío a todo México (${deliveryTotalMin}-${deliveryTotalMax} días hábiles)`,
          },
          unit_amount: Math.round(finalShippingCost * 100), // convertir a centavos
        },
        quantity: 1,
      })
    }

    // Cupón de descuento (porcentaje o monto fijo) para Stripe Checkout.
    let stripeDiscountCouponId: string | null = null
    if (discountAmount > 0 && discountType && discountType !== 'free_shipping') {
      try {
        const couponParams: Stripe.CouponCreateParams = { duration: 'once' }
        if (discountType === 'percentage') {
          couponParams.percent_off = Math.min(100, Math.max(0, discountValue))
        } else {
          couponParams.amount_off = Math.round(discountAmount * 100)
          couponParams.currency = 'mxn'
        }
        const stripeCoupon = await stripe.coupons.create(couponParams)
        stripeDiscountCouponId = stripeCoupon.id
      } catch (e: any) {
        console.warn('No se pudo crear el cupón en Stripe:', e?.message)
      }
    }

    // Configurar la sesión de Stripe Checkout
    const successWithOrder = body.successUrl || `${event.node.req.headers.origin || 'http://localhost:3002'}/checkout/success`
    const successUrlWithOrder = `${successWithOrder}${successWithOrder.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      line_items: lineItems,
      success_url: successUrlWithOrder,
      cancel_url: cancelUrl || `${event.node.req.headers.origin || 'http://localhost:3002'}/checkout/cancel`,
      payment_method_types: ['card'],
      // Nombre, teléfono, email y dirección los captura NUESTRO checkout;
      // Stripe solo cobra la tarjeta. billing en 'auto' para que pida la
      // dirección de facturación únicamente cuando la red de la tarjeta lo exija.
      billing_address_collection: 'auto',
      locale: 'es',
      metadata: {
        source: 'pitayalab-store',
        items_json: JSON.stringify(items.map(i => ({
          id: i.id || null,
          variantId: i.variantId || null,
          name: i.name,
          quantity: i.quantity,
          price: i.price,
        }))),
        // Nota general del pedido (opcional). Stripe limita cada valor de
        // metadata a 500 caracteres, por eso acotamos aquí.
        order_note: (orderNote || '').slice(0, 500),
        // Regalo + dedicatoria
        is_gift: isGift ? '1' : '0',
        gift_message: (giftMessage || '').slice(0, 500),
        // Método de envío elegido y dirección (para guardar en la orden vía webhook)
        shipping_method: (shippingLabel || shippingMethod || '').slice(0, 100),
        shipping_address: JSON.stringify(shippingAddress || {}).slice(0, 500),
        shipping_carrier: (shippingCarrier || '').slice(0, 60),
        shipping_service: (shippingService || '').slice(0, 60),
        // Sucursal de recogida elegida (solo en "Recoge cerca de ti").
        shipping_branch_code: (shippingBranchCode || '').slice(0, 60),
        shipping_branch_name: (shippingBranchName || '').slice(0, 200),
        shipping_branch_address: (shippingBranchAddress || '').slice(0, 300),
        // Claves que espera el webhook para validar el CP y armar la dirección
        // de Envía Fulfillment (el JSON `shipping_address` no se parsea ahí).
        shipping_cp: (shippingAddress?.postalCode || '').slice(0, 10),
        shipping_state: (shippingAddress?.state || '').slice(0, 60),
        shipping_city: (shippingAddress?.city || '').slice(0, 60),
        shipping_neighborhood: (shippingAddress?.district || '').slice(0, 60),
        // Cupón aplicado (para trazabilidad en la orden vía webhook)
        discount_code: discountCode || '',
        discount_amount: discountAmount ? String(discountAmount) : '',
      },
    }

    // Agregar email del cliente si se proporcionó
    if (customerEmail) {
      sessionParams.customer_email = customerEmail
    }

    // Aplicar el cupón de descuento (porcentaje/monto fijo) en Stripe
    if (stripeDiscountCouponId) {
      sessionParams.discounts = [{ coupon: stripeDiscountCouponId }]
    }

    const session = await stripe.checkout.sessions.create(sessionParams)

    // 🛒 Registrar/actualizar el carrito abandonado (upsert compartido con
    // /api/checkout/capture vía client_token). /create solo agrega el
    // stripe_session_id sobre la fila que ya capturó el email.
    // No bloquea el checkout si falla (mejor perder el registro que la venta).
    try {
      const subtotalPesos = items.reduce(
        (acc: number, i: any) => acc + (Number(i.price) || 0) * (Number(i.quantity) || 0),
        0
      ) / 100
      await upsertAbandonedCart(supabaseAdmin, clientToken, {
        stripe_session_id: session.id,
        customer_email: customerEmail || shippingAddress?.email || null,
        customer_name: shippingAddress?.name || null,
        customer_phone: shippingAddress?.phone || null,
        items,
        subtotal: subtotalPesos,
        shipping_cost: finalShippingCost,
        total: subtotalPesos + finalShippingCost - discountAmount,
        shipping_method: shippingMethod || shippingLabel || null,
      })
    } catch (e: any) {
      console.warn('No se pudo registrar el carrito abandonado:', e?.message)
    }

    // ⚠️ NO se crea la orden aquí. La orden se crea SOLO cuando Stripe
    // confirma el pago vía webhook (checkout.session.completed).
    // Esto evita que el panel se llene de órdenes pendientes/canceladas
    // de checkouts abandonados o pruebas.

    return {
      url: session.url,
      sessionId: session.id,
    }
  } catch (e) {
    console.error('Error creando checkout:', e)
    if (e.statusCode) throw e
    throw createError({ statusCode: 500, message: e.message })
  }
})
