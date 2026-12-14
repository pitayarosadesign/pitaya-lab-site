// 📧 Reenvía la prueba de correo al store (donde vive Resend), sin CORS y con
// el token compartido para que el navegador no exponga el secreto.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event).catch(() => ({}))
  const storeUrl = (config.public.storeUrl || 'https://www.pitayalab.com.mx').replace(/\/+$/, '')

  try {
    const res = await fetch(storeUrl + '/api/admin/test-email', {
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
        message: data?.error || 'Error enviando correo de prueba',
      })
    }
    return data
  } catch (e: any) {
    if (e?.statusCode) throw e
    console.error('Error enviando correo de prueba:', e)
    throw createError({ statusCode: 500, message: e?.message || 'Error enviando correo de prueba' })
  }
})
