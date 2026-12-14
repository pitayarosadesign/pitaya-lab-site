import { randomUUID } from 'node:crypto'

export interface AbandonedCartFields {
  stripe_session_id?: string | null
  customer_email?: string | null
  customer_name?: string | null
  customer_phone?: string | null
  items?: unknown
  subtotal?: number
  shipping_cost?: number
  total?: number
  shipping_method?: string | null
}

/**
 * Upsert compartido de `abandoned_carts` keyed por `client_token`.
 *
 * Lo usan /api/checkout/capture (email al salir del campo) y
 * /api/checkout/create (tras crear la sesión de Stripe) para eliminar la
 * carrera y la duplicación: ambos escriben la MISMA fila del navegador.
 *
 * Reglas:
 * - Actualiza la fila activa más reciente del token (open/expired/recovered/
 *   contacted). NUNCA toca filas terminales (converted/superseded): si el
 *   token solo apunta a una fila ya pagada o descartada, inserta una nueva.
 * - `recover_token` (enlace de recuperación del admin) solo se genera al
 *   insertar, para que esos enlaces sigan funcionando entre actualizaciones.
 */
export async function upsertAbandonedCart(
  supabaseAdmin: any,
  clientToken: string | null | undefined,
  fields: AbandonedCartFields
): Promise<string | null> {
  const token = String(clientToken || '').trim() || randomUUID()
  const now = new Date().toISOString()

  const { data: existing, error: selectError } = await supabaseAdmin
    .from('abandoned_carts')
    .select('id')
    .eq('client_token', token)
    .in('status', ['open', 'expired', 'recovered', 'contacted'])
    .order('created_at', { ascending: false })
    .limit(1)

  if (selectError) throw selectError

  if (existing && existing.length > 0) {
    const { error: updateError } = await supabaseAdmin
      .from('abandoned_carts')
      .update({ ...fields, updated_at: now })
      .eq('id', existing[0].id)
    if (updateError) throw updateError
    return existing[0].id
  }

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from('abandoned_carts')
    .insert({
      client_token: token,
      recover_token: randomUUID(),
      status: 'open',
      items: [],
      ...fields,
      updated_at: now,
    })
    .select('id')
    .single()

  if (insertError) throw insertError
  return inserted?.id ?? null
}
