// ✉️ Reenvía el envío de newsletter al store (donde vive Resend), sin CORS.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))

  const storeUrl = (config.public.storeUrl || 'https://www.pitayalab.com.mx').replace(/\/+$/, '')

  try {
    const res = await fetch(storeUrl + '/api/admin/newsletter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-api-token': config.adminApiToken,
      },
      body: JSON.stringify(body),
    })

    const data = await res.json()
    if (!res.ok || data?.error) {
      throw createError({
        statusCode: res.status || 500,
        message: data?.error || 'Error enviando newsletter',
      })
    }
    return data
  } catch (e: any) {
    if (e?.statusCode) throw e
    console.error('Error enviando newsletter:', e)
    throw createError({ statusCode: 500, message: e?.message || 'Error enviando newsletter' })
  }
})
