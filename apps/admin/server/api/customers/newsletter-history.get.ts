import { createClient } from '@supabase/supabase-js'

// 📬 Historial de campañas de newsletter + conteo de "nuevos desde la última".
export default defineEventHandler(async () => {
  const config = useRuntimeConfig()
  const supabaseAdmin = createClient(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data: campaigns, error } = await supabaseAdmin
    .from('newsletter_campaigns')
    .select('id, subject, recipient_count, status, created_at, sent_at')
    .order('created_at', { ascending: false })
    .limit(5)

  if (error) throw createError({ statusCode: 500, message: error.message })

  const lastCampaign = campaigns?.[0] || null

  // Conteo de clientes elegibles que NO recibieron la última campaña.
  let newSinceLastCount: number | null = null
  if (lastCampaign) {
    const { data: eligible } = await supabaseAdmin
      .from('customers')
      .select('id')
      .is('unsubscribed_at', null)
      .not('email', 'is', null)

    const { data: sentRows } = await supabaseAdmin
      .from('newsletter_recipients')
      .select('customer_id')
      .eq('campaign_id', lastCampaign.id)

    const sentIds = new Set((sentRows || []).map((r: any) => r.customer_id))
    newSinceLastCount = (eligible || []).filter((c: any) => !sentIds.has(c.id)).length
  }

  return { campaigns: campaigns || [], lastCampaign, newSinceLastCount }
})
