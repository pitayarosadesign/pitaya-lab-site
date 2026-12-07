/**
 * POST /api/shipping/quote
 * ------------------------
 * Cotiza en vivo con Envía.com los 2 métodos de envío:
 *   1. Envío a domicilio  -> paquetexpress / ground_do (puerta a puerta)
 *   2. Recoge cerca de ti -> servicio "ocurre" (recoger en sucursal de la
 *      paquetería) de las paqueterías activas de Envía. Devuelve las opciones
 *      más baratas disponibles para el C.P. del cliente.
 *
 * Origen (bodega PITAYA LAB) definido como constantes. El destino se recibe
 * como código postal y se resuelve a ciudad/estado con el Geocodes API de
 * Envía.com, de modo que el checkout solo pida el CP.
 */

import { validatePostalCode } from '../../utils/postalCode'

const ENVIA_SHIPPING_API = 'https://api.envia.com'
const ENVIA_GEOCODES_API = 'https://geocodes.envia.com'

// Bodega PITAYA LAB (Zapopan, Jalisco)
const ORIGIN = {
  name: 'Pitaya Lab',
  phone: '3312345678',
  street: 'Av. Mariano Otero',
  number: 'S/N',
  district: 'Mariano Otero',
  city: 'Zapopan',
  state: 'JA',
  country: 'MX',
  postalCode: '45236',
  phone_code: 'MX',
}

// Respaldo cuando un producto no tiene medidas de envío (todos deberían tenerlas).
const DEFAULT_PACKAGE = { weightKg: 1, lengthCm: 20, widthCm: 20, heightCm: 15 }

// Paqueterías de Envía con servicio "ocurre" (recoger en sucursal) en México.
// Cotizamos todas en paralelo y nos quedamos con las que devuelven una tarifa
// válida; una paquetería no activa en la cuenta simplemente no devuelve tarifa.
const OCURRE_CARRIERS = ['paquetexpress', 'estafeta', 'dhl', 'ups', 'afimex']

// Método estándar (puerta a puerta).
const STANDARD_METHOD = { carrier: 'paquetexpress', service: 'ground_do', label: 'Envío a domicilio' }

function enviaHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    // Cloudflare en Envía.com bloquea user-agents de bots (p. ej. undici).
    'User-Agent': 'PitayaLab/1.0 (https://www.pitayalab.com.mx)',
  }
}

// Resuelve CP -> { city, state, country } usando el Geocodes API de Envía.com
async function resolveZipcode(zipcode: string, token: string) {
  const res = await fetch(`${ENVIA_GEOCODES_API}/zipcode/MX/${encodeURIComponent(zipcode)}`, {
    headers: enviaHeaders(token),
  })
  const json = await res.json()
  // El Geocodes API responde un ARRAY: [{ zip_code, locality, state.code['2digit'], ... }]
  const entry = Array.isArray(json) ? json[0] : json?.data?.[0]
  if (!entry) return null
  const stateCode = entry.state?.code?.['2digit'] || entry.state?.iso_code?.split('-')[1] || ''
  return {
    city: entry.locality || entry.regions?.region_2 || entry.state?.name || '',
    state: stateCode,
    stateName: entry.state?.name || '',
    country: entry.country?.code || 'MX',
  }
}

// Un rate es de tipo "ocurre" (recoger en sucursal) si su servicio termina en
// "_oc" (ground_oc, air_oc, sameday_oc) o su descripción menciona "ocurr".
function isOcurreRate(rate: any) {
  const service = String(rate?.service || '')
  const desc = String(rate?.serviceDescription || '')
  return /_oc$/i.test(service) || /ocurr/i.test(desc)
}

function normalizeRate(carrier: string, rate: any) {
  return {
    carrier,
    carrierName: rate.carrierName || rate.carrier || carrier,
    service: rate.service || '',
    serviceDescription: rate.serviceDescription || '',
    deliveryEstimate: rate.deliveryEstimate || '',
    deliveryDate: rate.deliveryDate?.date || rate.deliveryDate || null,
    price: rate.totalPrice ?? rate.basePrice ?? 0,
    currency: rate.currency || 'MXN',
  }
}

// Cotiza un carrier y devuelve todas sus tarifas ([] si falla o no hay cobertura).
async function quoteRates(carrier: string, payload: any, token: string): Promise<any[]> {
  const body = { ...payload, shipment: { type: 1, import: 0, carrier } }
  try {
    const res = await fetch(`${ENVIA_SHIPPING_API}/ship/rate/`, {
      method: 'POST',
      headers: enviaHeaders(token),
      body: JSON.stringify(body),
    })
    const json = await res.json()
    if (!res.ok || json?.error) return []
    return Array.isArray(json?.data) ? json.data : []
  } catch {
    return []
  }
}

// Busca sucursales de recogida de una paquetería para el CP del cliente.
// "ocurre" = el paquete se entrega en una sucursal y el cliente lo recoge,
// por lo que pedimos capacidad de entrega (capacity: 2).
async function fetchBranches(carrier: string, payload: any, token: string): Promise<any[]> {
  const body = {
    carrier,
    capacity: 2,
    zipCodeCoverage: payload.destination.postalCode,
    packages: payload.packages.map((p: any) => ({
      weight: p.weight,
      length: p.dimensions.length,
      height: p.dimensions.height,
      width: p.dimensions.width,
    })),
  }
  try {
    const res = await fetch(`${ENVIA_SHIPPING_API}/ship/branches`, {
      method: 'POST',
      headers: enviaHeaders(token),
      body: JSON.stringify(body),
    })
    const json = await res.json()
    // La API reporta fallos con meta: "error" aunque devuelva HTTP 200.
    if (json?.meta === 'error' || !Array.isArray(json?.data)) return []
    return json.data
  } catch {
    return []
  }
}

function normalizeBranch(opt: any, b: any) {
  const addr = b?.address || {}
  const street = addr.street || ''
  const number = addr.number || ''
  const city = addr.city || addr.locality || ''
  const state = addr.state || ''
  const streetLine = [street, number].filter(Boolean).join(' ')
  const fullAddress = addr.address || [streetLine, city, state].filter(Boolean).join(', ')
  return {
    id: b?.branch_code || b?.branch_id || streetLine || b?.reference || '',
    branchCode: b?.branch_code || b?.branch_id || '',
    reference: b?.reference || '',
    name: b?.reference || fullAddress || 'Sucursal',
    address: fullAddress,
    carrier: opt.carrier,
    carrierName: opt.carrierName || opt.carrier,
    service: opt.service || '',
    price: opt.price,
    deliveryEstimate: opt.deliveryEstimate || '',
  }
}

// Cotiza el servicio estándar (ground_do) de la paquetería elegida.
async function quoteStandard(payload: any, token: string) {
  const rates = await quoteRates(STANDARD_METHOD.carrier, payload, token)
  const match = rates.find(r => r.service === STANDARD_METHOD.service)
  if (!match) {
    return { available: false, error: `Servicio ${STANDARD_METHOD.service} no disponible` }
  }
  return { available: true, ...normalizeRate(STANDARD_METHOD.carrier, match) }
}

// Cotiza "ocurre" en todas las paqueterías activas y devuelve las más baratas.
async function quotePickup(payload: any, token: string) {
  const results = await Promise.all(OCURRE_CARRIERS.map(carrier => quoteRates(carrier, payload, token)))

  const options: any[] = []
  results.forEach((rates, idx) => {
    const carrier = OCURRE_CARRIERS[idx]
    // Una tarifa "ocurre" por paquetería: la más barata de esa red.
    const cheapestOfCarrier = rates
      .filter(isOcurreRate)
      .sort((a, b) => (a.totalPrice ?? 0) - (b.totalPrice ?? 0))[0]
    if (cheapestOfCarrier) options.push(normalizeRate(carrier, cheapestOfCarrier))
  })

  options.sort((a, b) => a.price - b.price)

  // Hasta 2 sucursales para que el cliente elija dónde recoger, empezando por
  // la paquetería más barata con cobertura ocurre en el CP.
  const branches: any[] = []
  for (const opt of options) {
    if (branches.length >= 2) break
    const raw = await fetchBranches(opt.carrier, payload, token)
    for (const b of raw.slice(0, 2)) {
      branches.push(normalizeBranch(opt, b))
      if (branches.length >= 2) break
    }
  }

  return {
    available: options.length > 0,
    options: options.slice(0, 3),
    cheapest: options[0] || null,
    branches,
    message: options.length > 0
      ? ''
      : 'No hay puntos de recolección disponibles para tu código postal.',
  }
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const token = config.enviaApiKey

  if (!token) {
    throw createError({ statusCode: 503, message: 'Envía.com no está configurado' })
  }

  const body = await readBody(event)
  const postalCode = String(body?.postalCode || '').trim()
  const items = Array.isArray(body?.items) ? body.items : []

  if (!/^\d{5}$/.test(postalCode)) {
    throw createError({ statusCode: 400, message: 'Código postal inválido' })
  }

  // Resolver ciudad/estado desde el CP (o usar lo que mande el cliente)
  const resolved = await resolveZipcode(postalCode, token)
  if (!resolved && !body?.state) {
    throw createError({ statusCode: 404, message: 'No se pudo validar el código postal' })
  }

  // Estado canónico desde SEPOMEX (la misma fuente que usa el webhook al
  // confirmar el pago). Así el cliente muestra y reenvía el nombre exacto que
  // el validador espera, evitando desajustes de formato ("JA" vs "Jalisco").
  const sepomexState = validatePostalCode(postalCode).state

  const destination = {
    name: body?.name || 'Cliente',
    phone: body?.phone || '0000000000',
    street: body?.street || 'Por confirmar',
    number: body?.number || 'S/N',
    district: body?.district || resolved?.city || '',
    city: body?.city || resolved?.city || '',
    state: body?.state || resolved?.state || '',
    country: 'MX',
    postalCode,
    phone_code: 'MX',
  }

  // Un paquete por ítem; medidas por defecto si el producto no las trae.
  const packages = items.map((item: any) => {
    const weight = Number(item?.weightKg) > 0 ? Number(item.weightKg) : DEFAULT_PACKAGE.weightKg
    const length = Number(item?.lengthCm) > 0 ? Number(item.lengthCm) : DEFAULT_PACKAGE.lengthCm
    const width = Number(item?.widthCm) > 0 ? Number(item.widthCm) : DEFAULT_PACKAGE.widthCm
    const height = Number(item?.heightCm) > 0 ? Number(item.heightCm) : DEFAULT_PACKAGE.heightCm
    return {
      type: 'box',
      content: item?.name ? String(item.name).slice(0, 50) : 'Producto Pitaya Lab',
      amount: Math.max(1, Number(item?.quantity) || 1),
      name: item?.name ? String(item.name).slice(0, 50) : 'Paquete estándar',
      declaredValue: Number(item?.price) > 0 ? Math.round(Number(item.price)) : 0,
      lengthUnit: 'CM',
      weightUnit: 'KG',
      weight,
      dimensions: { length, width, height },
    }
  })

  // Origen parametrizable por .env (SHIPPING_ORIGIN_ZIP; por defecto Zapopan 45236).
  const origin = { ...ORIGIN, postalCode: config.shippingOriginZip || ORIGIN.postalCode }

  const payload = {
    origin,
    destination,
    packages,
    settings: { currency: 'MXN' },
  }

  // Cotizar ambos métodos en paralelo.
  const [standard, pickup] = await Promise.all([
    quoteStandard(payload, token),
    quotePickup(payload, token),
  ])

  return {
    postalCode,
    destination: {
      city: destination.city,
      state: sepomexState || resolved?.stateName || destination.state,
      country: 'MX',
    },
    methods: {
      standard: { key: 'standard', ...STANDARD_METHOD, ...standard },
      pickup: { key: 'pickup', label: 'Recoge cerca de ti', ...pickup },
    },
  }
})
