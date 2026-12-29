/**
 * POST /api/shipping/coverage
 * ---------------------------
 * Valida si un código postal tiene cobertura de "Recoge cerca de ti" (servicio
 * ocurre de las paqueterías de Envía), sin cotizar el pedido completo. Cotiza
 * únicamente el servicio ocurre con un paquete mínimo para saber si alguna
 * paquetería activa ofrece el servicio en ese destino.
 *
 * Usado por el mini-validador de C.P. del carrito (rápido y ligero).
 */

const ENVIA_SHIPPING_API = 'https://api.envia.com'
const ENVIA_GEOCODES_API = 'https://geocodes.envia.com'

// Almacén Envía Fulfillment (Los Reyes Acaquilpan, La Paz, Estado de México) — igual que en quote.post.ts
const ORIGIN = {
  name: 'Pitaya Lab',
  phone: '3312345678',
  street: 'Camino a la Cantera',
  number: '16, Bodega D-1',
  district: 'Los Reyes Acaquilpan Centro',
  city: 'Los Reyes Acaquilpan (La Paz)',
  state: 'EM',
  country: 'MX',
  postalCode: '56400',
  phone_code: 'MX',
}

// Paqueterías de Envía con servicio "ocurre" (recoger en sucursal) en México.
const OCURRE_CARRIERS = ['paquetexpress', 'estafeta', 'dhl', 'ups', 'afimex']

function enviaHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'PitayaLab/1.0 (https://www.pitayalab.com.mx)',
  }
}

// Resuelve CP -> { city, state } usando el Geocodes API de Envía.com
async function resolveZipcode(zipcode: string, token: string) {
  const res = await fetch(`${ENVIA_GEOCODES_API}/zipcode/MX/${encodeURIComponent(zipcode)}`, {
    headers: enviaHeaders(token),
  })
  const json = await res.json()
  const entry = Array.isArray(json) ? json[0] : json?.data?.[0]
  if (!entry) return null
  const stateCode = entry.state?.code?.['2digit'] || entry.state?.iso_code?.split('-')[1] || ''
  return {
    city: entry.locality || entry.regions?.region_2 || entry.state?.name || '',
    state: stateCode,
    country: entry.country?.code || 'MX',
  }
}

function isOcurreRate(rate: any) {
  const service = String(rate?.service || '')
  const desc = String(rate?.serviceDescription || '')
  return /_oc$/i.test(service) || /ocurr/i.test(desc)
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const token = config.enviaApiKey

  if (!token) {
    throw createError({ statusCode: 503, message: 'Envía.com no está configurado' })
  }

  const body = await readBody(event)
  const postalCode = String(body?.postalCode || '').trim()

  if (!/^\d{5}$/.test(postalCode)) {
    throw createError({ statusCode: 400, message: 'Código postal inválido' })
  }

  const resolved = await resolveZipcode(postalCode, token)

  const payload = {
    origin: { ...ORIGIN, postalCode: config.shippingOriginZip || ORIGIN.postalCode },
    destination: {
      name: 'Cliente',
      phone: '0000000000',
      street: 'Por confirmar',
      number: 'S/N',
      district: resolved?.city || '',
      city: resolved?.city || '',
      state: resolved?.state || '',
      country: 'MX',
      postalCode,
      phone_code: 'MX',
    },
    packages: [
      {
        type: 'box',
        content: 'Producto Pitaya Lab',
        amount: 1,
        name: 'Paquete estándar',
        declaredValue: 100,
        lengthUnit: 'CM',
        weightUnit: 'KG',
        weight: 1,
        dimensions: { length: 20, width: 20, height: 15 },
      },
    ],
    settings: { currency: 'MXN' },
  }

  try {
    const results = await Promise.all(
      OCURRE_CARRIERS.map(async (carrier) => {
        try {
          const res = await fetch(`${ENVIA_SHIPPING_API}/ship/rate/`, {
            method: 'POST',
            headers: enviaHeaders(token),
            body: JSON.stringify({ ...payload, shipment: { type: 1, import: 0, carrier } }),
          })
          const json = await res.json()
          return Array.isArray(json?.data) ? json.data : []
        } catch {
          return []
        }
      })
    )
    const hasPickupCoverage = results.some(rates => rates.some(isOcurreRate))
    return { postalCode, hasPickupCoverage }
  } catch (e) {
    // Ante un fallo de red/Envía, no bloqueamos el carrito: se trata como sin cobertura.
    return { postalCode, hasPickupCoverage: false }
  }
})
