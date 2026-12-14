// 📧 Plantillas de correo de carrito abandonado (recordatorio + empujón final).
// Viven en `site_config` (clave `abandoned_cart_emails`). Si aún no se han
// personalizado desde el panel, usamos estas por defecto.

export const DEFAULT_TEMPLATES = {
  reminder: {
    name: 'Recordatorio (2 horas · sin descuento)',
    subject: 'Tus aromas de PITAYA LAB siguen apartados ✨',
    preview: 'Asegura tu entrega antes de Navidad pidiendo a más tardar el 18 de diciembre.',
    body: `Hola [Nombre],

Guardamos los productos que dejaste en tu carrito para que puedas retomar tu compra en un clic cuando estés listo:

[Lista de productos del carrito]

Recuerda que en tu pedido cuentas con:

Recolección gratis en punto cercano desde $399 MXN.

Envío a domicilio gratis desde $695 MXN.

Pago seguro con tarjeta, Apple Pay, Google Pay o Meses Sin Intereses.

⏳ Importante: Para asegurar que tus productos lleguen antes de Navidad, confirma tu pedido a más tardar el 18 de diciembre.

👉 Retomar mi carrito aquí: https://www.pitayalab.com.mx/recover/[TOKEN]

Si tienes alguna duda con tu envío o aromas, respóndenos directamente a este correo o escríbenos por WhatsApp y con gusto te ayudamos.

Un abrazo,

Equipo PITAYA LAB`,
  },
  incentive: {
    name: 'Empujón final (24 horas · 10% descuento)',
    subject: 'Un 10% de regalo para completar tu pedido en PITAYA LAB 🎁',
    preview: 'Aprovecha tu cupón VUELVE10 hoy antes de que se agote el corte navideño.',
    body: `Hola [Nombre],

Sabemos que en diciembre los días vuelan, así que queremos darte un detalle especial para que no te quedes sin tus favoritos de PITAYA LAB.

Usa el código VUELVE10 y obtén 10% de descuento adicional en los artículos de tu carrito (además de mantener tus beneficios de envío):

👉 Aplicar mi 10% y finalizar compra: https://www.pitayalab.com.mx/recover/[TOKEN]?coupon=VUELVE10

Tu selección sigue lista, pero nuestro inventario navideño se mueve rápido y el corte de envíos para entrega antes de Navidad cierra el 18 de diciembre.

Te esperamos en la tienda,

Equipo PITAYA LAB`,
  },
}

export type AbandonedCartTemplate = {
  name: string
  subject: string
  preview: string
  body: string
}

// Lee las plantillas desde site_config y aplica las de defecto por clave.
export async function getAbandonedCartTemplates(
  supabaseAdmin: any
): Promise<Record<'reminder' | 'incentive', AbandonedCartTemplate>> {
  const { data, error } = await supabaseAdmin
    .from('site_config')
    .select('value')
    .eq('key', 'abandoned_cart_emails')
    .maybeSingle()

  if (error) throw error

  const value = data?.value || {}
  return {
    reminder: value?.reminder || DEFAULT_TEMPLATES.reminder,
    incentive: value?.incentive || DEFAULT_TEMPLATES.incentive,
  }
}
