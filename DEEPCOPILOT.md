# PITAYA LAB — Proyecto (DEEPCOPILOT)

Notas de arquitectura e integraciones para referencia en futuras sesiones.

## 0. Índice Rápido y Mapa de Dependencias

> **Límite §0 (4096 bytes):** sin detalles largos, tablas de env vars ni rutas completas. Módulo nuevo = una fila compacta + su sección `§N`. Verifica que el prefijo hasta el final de §0 pese menos de 4096 bytes.

**Regla de lectura mínima:** lee solo esta sección 0 primero; identifica el/los módulo(s) de la tarea y consulta únicamente esas secciones.

**Mapa de frentes:**
- `apps/store` — tienda pública: SSR, carrito, checkout, Meta/CAPI, APIs públicas y `/api/admin/*` protegidas.
- `apps/admin` — backoffice: UI de gestión + endpoints proxy que reenvían al store con `x-admin-api-token`.
- **Duplicados:** `abandonedCartTemplates.ts` y `whatsapp.ts` en ambos frentes → si editas uno, sincroniza el otro (§14).
- **Frente en la tabla:** `store` = solo tienda · `admin` = solo backoffice · `ambos [proxy]` = admin reenvía al store.

### Tabla de Impacto

| Módulo (§) | Frente | Dependencias que afecta | Verificar si se modifica |
|---|---|---|---|
| Meta Pixel + CAPI (§1) | store | Kits (§3) `content_ids` `sku\|\|id`; Cupones (§9)/Pop-up (§10) eventos checkout; Envía (§2) `Purchase` | `content_ids` vs feed `/api/meta/catalog.json`; dedupe `event_id`; env CAPI |
| Envía Fulfillment (§2) | ambos [proxy] | Kits (§3) SKU; envío (§4) Punto Post + `SHIPPING_ORIGIN_ZIP`; Webhook WA (§12) `fulfillment_status`; checkout (§5) | `envia_variant_id`+`stock`; flag `ENVIA_FULFILLMENT_ENABLED`; contrato webhooks |
| Kits virtuales (§3) | ambos [proxy] | Envía (§2) `.xlsx`/SKU; Meta Pixel (§1) `content_ids`; checkout (§5) `getKitStockMap` | migraciones `044`/`045`; `kitStock.ts`; SKU del kit en Envía |
| Reglas de envío (§4) | ambos [proxy] | Envía (§2) cobertura Punto Post; Cupones (§9) `free_shipping`; checkout (§5) leyenda | claves `free_shipping_min`/`shipping_fee`; ambos métodos cobran igual; `ShippingEditor.vue` |
| Carritos abandonados (§5) | store | Correo (§6) y WhatsApp (§11); cron (§13); webhook Stripe (§2) `converted`/`superseded` | `client_token` en `clearCart`; `upsertAbandonedCart`; migración `054` |
| Correo de recuperación (§6) | ambos [proxy] | Carritos (§5); cron (§13); Resend (§7) `send-email` | `abandonedCartTemplates.ts`; marcadores `[Nombre]`/`[Lista]`/`[TOKEN]`; `contacted` |
| Correos Resend (§7) | ambos [proxy] | Recuperación (§6); tracking/delivered (§2); checkout; Seguridad (§8) | `{ data, error }`; `RESEND_API_KEY`; nombre exacto `ADMIN_API_TOKEN` |
| Seguridad interna (§8) | ambos [proxy] | `/api/admin/*` del store (§6, §7, newsletter); WhatsApp (§11) | `x-admin-api-token` + `timingSafeEqual`; token en Vercel tienda Y admin |
| Cupones (§9) | ambos [proxy] | Pop-up (§10) `BIENVENIDO10`; cron (§13) `VUELVE10`; checkout (§5); envío (§4) `free_shipping`; Lealtad (§15) `PTS*` | `findValidCoupon`; migraciones `052`/`060`; `computeDiscount`; `has_prior_purchase` |
| Pop-up de bienvenida (§10) | store | Cupones (§9); checkout (§5) `pitaya-coupon`; Meta Pixel (§1); newsletter | `welcomeCouponCode`; `pitaya-promo-seen` (4 s/7 días); `POST /api/promotions/welcome` |
| WhatsApp carrito (§11) | ambos [proxy] | Carritos (§5); cron (§13); Webhook WA (§12) | `normalizeWaPhone`; plantilla `abandoned_cart_recovery`; `WHATSAPP_*` en tienda Y admin |
| Webhook WhatsApp (§12) | store | Envía (§2) `track_order` → `fulfillment_status`; WhatsApp (§11) utils | `WHATSAPP_VERIFY_TOKEN`/`WHATSAPP_APP_SECRET`; callback `/api/whatsapp/webhook`; campo `messages` |
| Automatización cron (§13) | store | Carritos (§5); Correo (§6); WhatsApp (§11); Cupones (§9) `VUELVE10` | `CRON_SECRET`; `contacted_stage` (061); cron-job.org 30 min |
| Lealtad (§15) | ambos | Cupones (§9) `new_customer_only`; webhook Stripe (§2) puntos; clientes; pedidos `order_number` (§2) | migraciones `062`/`063`; `loyalty.ts`+`loyaltyToken.ts`; `/api/loyalty/*`; `loyalty_config` |

---

## 1. Meta Pixel + API de Conversiones (CAPI)

### Datos clave
- Pixel ID: `1031196445800113`
- Catálogo (anuncios dinámicos): `Catálogo_Productos`, ID `1066534639454833`
- Dominio correcto: `pitayalab.com.mx` (el viejo `pitayarosadesign.com` ya no se usa)

### Código base (píxel del navegador)
- Vive en `apps/store/nuxt.config.ts` → `app.head.script` + `app.head.noscript`.
- Se inyecta en el `<head>` de todas las páginas (SSR, primer render).
- El ID numérico sale de `process.env.NUXT_PUBLIC_FB_PIXEL_ID` con fallback `1031196445800113`.
- No está en `app.vue`: se movió a `nuxt.config.ts` para garantizar head global y evitar duplicados.

### Eventos (navegador + CAPI)
Helper central: `apps/store/composables/useFbPixel.ts` → `trackFbEvent(name, params, userData?)`.
- Dispara `fbq('track', ...)` en el navegador Y reenvía a CAPI con el mismo `event_id` (dedupe).
- `userData.email` / `userData.phone` se hashean con SHA-256 (`em`/`ph`) usando `crypto.subtle` en el cliente.

Eventos cableados:
| Evento | Archivo | Notas |
|---|---|---|
| `ViewContent` | `pages/product/[slug].vue` | watch sobre `product` |
| `AddToCart` | `stores/cart.ts` → `addItem` | usa `item.sku \|\| item.id` |
| `InitiateCheckout` | `pages/checkout/index.vue` → `onMounted` | incluye `em`/`ph` del form |
| `Purchase` | `pages/checkout/success.vue` → `onMounted` | incluye `em`/`ph` de la sesión; lee el total antes de limpiar el carrito |

### API de conversiones (server-to-server)
- Endpoint: `apps/store/server/api/meta/capi.post.ts` → `POST /api/meta/capi`.
- Reenvía a `https://graph.facebook.com/v21.0/{pixel_id}/events`.
- Añade `client_ip_address` (x-forwarded-for → x-real-ip → socket) y `client_user_agent`.
- Acepta `fbp`, `fbc`, `em`, `ph` del cliente (whitelist).
- El token solo vive en el servidor: `runtimeConfig.metaCapiToken`.

### content_ids (IMPORTANTE para anuncios dinámicos)
- Deben coincidir con el `id` del feed del catálogo: `/api/meta/catalog.json` emite un item por variante activa (cuando el producto tiene variantes) con `id: variant.sku || product.sku || product.id`; sin variantes usa `product.sku || product.id`.
- Por eso todos los eventos mandan `content_ids: [sku || id]` (el SKU de la variante cuando existe).
- Si se agrega un evento nuevo, usar siempre `sku || id` (no el `id` solo).

### Variables de entorno
- `FACEBOOK_PIXEL_ID` (o `META_CAPI_ACCESS_TOKEN`): **token de acceso CAPI** (secreto, empieza con `EAA…`). Solo servidor. Requerido en Vercel (proyecto tienda).
- `NUXT_PUBLIC_FB_PIXEL_ID`: opcional, override del ID numérico (default `1031196445800113`).
- En Vercel: Settings → Environment Variables. `.env` local solo aplica en desarrollo.

### Cómo probar
1. Events Manager → **Probar eventos (Test Events)** → copiar `test_event_code`.
2. O navegar el sitio (ver producto → agregar → checkout) y revisar que aparezcan eventos con origen **Servidor**.
3. El `test_event_code` nunca va en eventos de producción (nuestro endpoint no lo envía).

### Estado
- ✅ Píxel base en head, eventos de conversión, CAPI, `content_ids` alineados, `em`/`ph` hasheados.
- Dataset Quality se consulta desde el panel de Meta (sin pendientes de código).

---

## 2. Envía Fulfillment (3PL)

### Datos clave
- Base API: `https://apifulfillment.envia.com` (sandbox: `https://fulfillment-api-test.envia.com`).
- Auth: `Authorization: Bearer <token>` en todas las rutas.
- `companyId 16466`, `warehouseId 324`, `shopId 4060` (Pitaya Lab, MXN).
- Las rutas de fulfillment llevan prefijo `/company/{companyId}`.

### Cliente helper
- `apps/store/server/utils/enviaFulfillment.ts` → `enviaFulfillmentFetch`, `getEnviaFulfillmentCompanyId`, `getEnviaFulfillmentWarehouseId`, `createEnviaFulfillmentOrder`, `fetchEnviaFulfillmentInventoryRaw`.
- `companyId`/`warehouseId` salen del runtimeConfig si están, si no de `GET /auth/me`.

### Sync de stock + mapeo SKU → variantId
- `apps/store/server/api/shipping/envia-fulfillment-sync.post.ts` → `POST /api/shipping/envia-fulfillment-sync`.
- Consulta `GET /company/{id}/warehouse/inventory`, empareja por SKU (exacto y normalizado) contra `product_variants` y `products`, y escribe `envia_variant_id` **y** `stock` (el `available` de Envía).
- Respuesta del inventario: `{ totalRows, products: [{ productId, variantId, sku, name, warehouses: [{ warehouseId, quantity, available, shrinkageQuantity }] }] }`.
- El sync es manual. Para tiempo real existe el webhook `onInventoryModification` (ver abajo).

### Creación de orden en Envía al confirmar pago
- `apps/store/server/api/checkout/webhook.post.ts` (evento `checkout.session.completed` de Stripe).
- Helper `createEnviaFulfillmentForOrder` resuelve `envia_variant_id` por producto/variante y arma el payload de `POST /company/{id}/client/order/create`.
- Routing: **solo** se envían los productos con `envia_variant_id`; los recuerdos (hechos a mano, sin variantId) se excluyen automáticamente.
- Idempotencia: se anota `Envía Fulfillment: orden XXXX creada` (o `ERROR`) en `orders.admin_notes`; los reintentos de Stripe no duplican.
- Payload de `order/create`: `warehouseId, orderIdentifier (PIT-XXXX), ecommerceStatus, total, currency, email, products[{ variantId, quantity, price, discount }], shippingAddress (firstName/lastName/address1/district/city/state{code,name}/country{code,name}/postalCode/phone/references)`.
- `apps/store/stores/cart.ts` → `getCheckoutItems()` debe incluir `id` y `variantId` (se corrigió); sin eso el webhook no resuelve nada.

### Feature flag ENVIA_FULFILLMENT_ENABLED (pausa / reactivación)
- Bandera `ENVIA_FULFILLMENT_ENABLED` en `.env` y `runtimeConfig.enviaFulfillmentEnabled` (default `false`). Se setea igual en Vercel (proyectos tienda y admin).
- `true`  → al confirmar pago se crea la orden en Envía Fulfillment (flujo normal).
- `false` → NO se crea la orden en Envía; el webhook marca `fulfillment_status: 'pending_fulfillment'`, descuenta el stock vendible online (variante → trigger 042 recalcula `products.stock`) y loguea `[Shipping] Envia Fulfillment desactivado...`.
- El fulfillment manual del admin (`manualOrderFulfillment.ts`) también respeta la bandera.
- Para REACTIVAR: `ENVIA_FULFILLMENT_ENABLED=true` en `.env` y en Vercel. No requiere cambios de código.

### Disponibilidad en tienda (solo CDMX)
- `products.stock` / `product_variants.stock` = stock online de Envía CDMX; es el ÚNICO stock vendible en la tienda.
- El stock físico local vive en `inventory_by_location` (`almacen_local` = Jalisco, `almacen_central` = CDMX).
- Jalisco (`almacen_local`) NO se suma a la disponibilidad: funciona como colchón de reabastecimiento; se transfiere a CDMX (inbound) antes de venderse.
- Helper conservado por si se quiere volver a sumar Jalisco: `apps/store/server/utils/localStock.ts` (`getLocalStockMap`). Hoy no se usa desde ningún endpoint.

### Webhooks de Envía (registrados con URLs distintas)
Envía registra **un webhook por URL**; por eso hay una ruta por evento:

| Evento | URL | Endpoint | Estado |
|---|---|---|---|
| `onOrderUpdate` | `/api/shipping/envia-fulfillment-webhook` | `.../envia-fulfillment-webhook.post.ts` | implementado (mapea `fulfillment_status` + guía) |
| `onOrderDelete` | `/api/shipping/envia-fulfillment-webhook-delete` | `...-delete.post.ts` | implementado (marca `cancelled`) |
| `onInventoryModification` | `/api/shipping/envia-fulfillment-webhook-inventory` | `...-inventory.post.ts` | implementado (parseo defensivo + log) |

- `onInventoryModification` actualiza `stock` por SKU o `envia_variant_id`; SIEMPRE loguea el payload crudo para afinar el contrato.
- `onOrderUpdate`/`onOrderDelete` mapean el estado a `orders.fulfillment_status` de forma defensiva (parsing tolerante + log del payload crudo para afinar el contrato con la primera venta real). Helper compartido: `apps/store/server/utils/enviaFulfillmentWebhook.ts`.

### Variables de entorno (Vercel, proyecto tienda)
- `ENVIA_FULFILLMENT_TOKEN` (secreto, Bearer). Requerido.
- `ENVIA_FULFILLMENT_API_BASE` (default `https://apifulfillment.envia.com`).
- `ENVIA_FULFILLMENT_COMPANY_ID`, `ENVIA_FULFILLMENT_WAREHOUSE_ID`, `ENVIA_FULFILLMENT_SHOP_ID` (opcionales, overrides).
- `ENVIA_FULFILLMENT_ENABLED` (`true`/`false`, default `false`) — activa/desactiva la creación automática de órdenes en Envía.
- `SHIPPING_ORIGIN_ZIP` (default `56400`) — CP origen de las cotizaciones en vivo (`quote.post.ts`). Corresponde al almacén Envía Fulfillment "Ciudad de México MX" (Los Reyes Acaquilpan, La Paz, Estado de México, EM).

### Pendiente
- Envía.com **tracking** (guías de paquetería) es OTRO producto distinto: endpoint `POST /api/shipping/envia-webhook` (`apps/store/server/api/shipping/envia-webhook.post.ts`).

---

## 3. Kits virtuales (bundles por disponibilidad)

- Un kit es un `products` con `is_kit = true`, SKU propio y una variante espejo (mismo SKU). Se vende como producto normal en la tienda.
- Componentes: tabla `kit_items(kit_product_id, component_variant_id, quantity, sort_order)` (migraciones `044_kit_items.sql` + `045_kit_items_variant.sql`). Cada componente es una VARIANTE (SKU específico, ej. 250 ml), no un producto genérico.
- Disponibilidad = `min(floor(stock_componente / cantidad))` entre componentes. Helper: `apps/store/server/utils/kitStock.ts` (`getKitStockMap`), aplicado en `products/index.get.ts`, `products/[slug].get.ts` y `checkout/create.post.ts`.
- Envía crea el kit desde su panel: Inventario → "Agregar kit" (manual o masivo). El SKU del kit lo CREA Envía (no requiere SKU previo) y debe coincidir con el de nuestro admin. Export `.xlsx` para carga masiva: `apps/admin/server/api/kits/export-envia.get.ts` (columnas `Bundle SKU* | Bundle Name | Product SKU* | Product Quantity`; SKU y nombre del kit solo en la primera fila de cada kit). Generador nativo sin deps: `apps/admin/server/utils/xlsx.ts`.
- Gestión: admin → **Kits** (`apps/admin/pages/kits/index.vue` + `apps/admin/server/api/kits/*`). Crear/editar/eliminar/registrar sin tocar código.
- ✅ Migraciones `044_kit_items.sql` y `045_kit_items_variant.sql` aplicadas en Supabase.

---

## 4. Reglas de envío (site_config.shipping)

- Claves vigentes: `free_shipping_min` (695, envío gratis desde este monto) y `shipping_fee` (99, tarifa plana por debajo del mínimo).
- **Ambos métodos cobran igual**: «Envío a domicilio» y «Recoge cerca de ti» son gratis desde `free_shipping_min` y pagan `shipping_fee` por debajo. La tarifa cotizada por Envía ya NO se usa para cobrar (solo cobertura de CP y ETA); `point_post_free_min` / `point_post_price` quedaron obsoletas y el editor las descarta al guardar.
- Fuente única: `apps/store/composables/useShipping.ts` (`standardShippingCost` = `pickupShippingCost`). El servidor recalcula el cobro en `checkout/create.post.ts` con las mismas claves (no confía en el cliente).
- Configurable en **Admin → Editor del Sitio → Globales → Envíos** (`ShippingEditor.vue`). La leyenda del carrito usa `shipping_fee` como "desde $X".

---

## 5. Carritos abandonados: captura temprana + upsert

### Flujo
- `client_token` (localStorage `pitaya-cart-token`, UUID del navegador) identifica la fila de `abandoned_carts` de cada sesión. Se crea en `cart.init()` y se **regenera en `cart.clearCart()`** (que `checkout/success.vue` ejecuta al montar) para que el token de una compra terminada no "resetee" su fila convertida.
- `POST /api/checkout/capture` (`checkout/capture.post.ts`) se dispara en el **blur** del email con debounce de 1.5 s (`pages/checkout/index.vue` → `scheduleCapture`). Captura email/nombre/teléfono/items + subtotal (sin envío ni descuento aún).
- `POST /api/checkout/create` crea la sesión de Stripe y luego agrega `stripe_session_id` sobre la MISMA fila vía el upsert compartido.

### Upsert compartido (anti-carrera + candado)
- `apps/store/server/utils/upsertAbandonedCart.ts` → `upsertAbandonedCart(supabaseAdmin, clientToken, fields)`.
- Actualiza la fila activa más reciente del token (open/expired/recovered/contacted). **Nunca** toca `converted`/`superseded`: si el token solo apunta a una fila terminal, inserta una fila nueva.
- `recover_token` (enlace de recuperación del admin) solo se genera al insertar, para no romper los enlaces existentes.
- `handlePay` cancela la captura pendiente y espera la que esté en vuelo antes de llamar a `/create` (mitiga la carrera /capture ↔ /create).

### Barrido en checkout.session.completed
- Marca `converted` la fila de la sesión pagada y `superseded` las demás `open`/`expired` del mismo correo con `.or('stripe_session_id.is.null,stripe_session_id.neq.' + id)` (incluye las filas capturadas antes de Stripe, sin session id).

### Estado / pendiente
- ✅ Upsert compartido, token regenerado en `clearCart`, candado server-side, `.or()` corregido.
- ✅ Migración `054_abandoned_carts_client_token.sql` aplicada en Supabase.
- ⏳ Definir retención/limpieza de carritos `open` viejos (PII de no-compradores). El `beforeunload` + `sendBeacon` para cubrir el blur incompleto quedó descartado por ahora.

---

## 6. Envío de correo de recuperación (carritos abandonados)

- Botón "✉️ Enviar correo" en `apps/admin/pages/carts/index.vue` → modal con plantilla editable (Recordatorio / Empujón final 10%) y marcadores `[Nombre]`, `[Lista de productos del carrito]`, `[TOKEN]`.
- Plantillas compartidas: `apps/admin/server/utils/abandonedCartTemplates.ts` (usadas por `carts/templates.get.ts` y `carts/send.post.ts`).
- `apps/admin/server/api/carts/send.post.ts`: renderiza el HTML (productos + botón de recuperación) y reenvía al store; marca el carrito `contacted`.
- `apps/store/server/api/admin/send-email.post.ts`: envía por Resend envuelto en `emailLayout`, usando el remitente de `email_config`.
- Además del botón manual, existe **automatización por cron** (recordatorio 2h + empujón 24h + WhatsApp). Ver §13 «Automatización de carritos abandonados (cron)».

---

## 7. Correos (Resend): gotchas y variables

### Patrón del SDK de Resend v6
- `resend.emails.send()` **no lanza** ante errores de API (dominio/remitente no verificado, cuota, key inválida); devuelve `{ data, error }`.
- Por eso los endpoints de correo del store (`admin/send-email`, `send-tracking-email`, `send-delivered-email`, `test-email`) y el webhook de checkout hacen `const { error: sendError } = await resend.emails.send(...)` y revisan `sendError` antes de reportar éxito.

### Variables de entorno (Vercel, proyecto TIENDA)
- `RESEND_API_KEY` (secreto, empieza `re_…`). Requerido.
- `ADMIN_API_TOKEN` (token compartido admin↔store). Requerido y con **nombre exacto**: un typo en el nombre provoca `503 "Token de admin no configurado en el servidor"` en todos los `/api/admin/*` (falla antes de llegar a Resend).
- Remitente default: `pedidos@pitayalab.com.mx` (dominio `pitayalab.com.mx` verificado en Resend); configurable en `site_config.email_config` (`fromName`, `fromEmail`, `adminEmail`, `contactEmail`).

### Forma de errores HTTP (Nitro/H3)
- Un `createError` se serializa como `{ error: true, message: "..." }`; `error` es un **flag booleano**, el mensaje real está en `message`.
- Los proxies del admin deben extraer el mensaje de `message` (error HTTP) o de `error` cuando es string (error de negocio `{ error, sent:false }`). Si se usa `sendResult.error` a secas, la UI muestra `true`.

### Migración de carritos abandonados
- `055_abandoned_carts_contacted_at.sql`: agrega `contacted_at` (la tabla solo tenía `recovered_at`). Aplicada en Supabase.
- Los estados `converted`/`superseded`/`expired` solo escriben `status` + `updated_at` (sin columnas `*_at` dedicadas).

---

## 8. Seguridad de endpoints internos (admin ↔ store)

- Token compartido `ADMIN_API_TOKEN` (secreto; en `.env` local y en Vercel, proyectos tienda y admin). No va en git.
- Store: `apps/store/server/utils/requireAdminApiToken.ts` valida el header `x-admin-api-token` con `timingSafeEqual` (fail closed: 503 si no está configurado, 401 si no coincide). Protege todos los `/api/admin/*` del store: `newsletter`, `send-tracking-email`, `send-delivered-email`, `test-email`, `send-email`.
- Admin: los proxies (`customers/newsletter.post.ts`, `carts/send.post.ts`, `orders/send-tracking-email.post.ts`, `orders/send-delivered-email.post.ts`, `admin/test-email.post.ts`) reenvían al store con ese header.
- Panel admin: protegido en Vercel con **Deployment Protection → All Deployments + Vercel Authentication** (cubre también los `/api/*` del admin). La tienda pública **no** debe llevar esta protección.

---

## 9. Cupones: validación server-side y «solo nuevos clientes»

### Tabla y columnas
- `coupons` (migración 001) con `max_uses_per_customer` (052) y `new_customer_only` (060).
- La migración 060 además siembra el cupón `BIENVENIDO10` (10%, `new_customer_only=true`, `max_uses_per_customer=1`, activo). Idempotente (`ON CONFLICT (code) DO NOTHING`).

### Validación
- `apps/store/server/utils/coupons.ts` → `findValidCoupon(supabaseAdmin, code, subtotal, customerEmail?, customerPhone?)`: valida `is_active`, fechas (`starts_at`/`ends_at`), `usage_limit` (contra `coupon_usages`), `max_uses_per_customer` y `new_customer_only` (contra `customers` con `total_orders > 0`, `.ilike` del email, **más** `has_prior_purchase` por teléfono — ver §15).
- `computeDiscount(coupon, subtotal)` aplica `percentage` / `fixed_amount` / `free_shipping`.
- Sin email no se puede verificar límite por cliente ni «solo nuevos clientes»; `checkout/create.post.ts` re-valida con el correo real antes de cobrar.

### Admin
- `apps/admin/pages/coupons/index.vue` + `apps/admin/server/api/coupons/*`: toggle «Solo nuevos clientes», badge ámbar en la lista y `new_customer_only` persistido en POST/PUT.

---

## 10. Pop-up de bienvenida (10% primer pedido)

- Componente `apps/store/components/PromoPopup.vue`, montado en `apps/store/layouts/default.vue` (todo el sitio).
- Aparece a los 4 s, una vez cada 7 días (localStorage `pitaya-promo-seen`). Estado compartido en `apps/store/composables/usePromoPopup.ts` (abre desde la cinta promocional vía `link = #cupon`).
- Flujo de 2 pasos con un CTA por paso: (1) pide nombre (opcional) + correo; (2) revela el código y botón Copiar. Código: `config.public.welcomeCouponCode` (env `NUXT_PUBLIC_WELCOME_COUPON_CODE`, default `BIENVENIDO10`).
- `POST /api/promotions/welcome` (`apps/store/server/api/promotions/welcome.post.ts`): solo nuevos clientes → si el correo ya existe en `customers` responde 409 y NO entrega código; si es nuevo, registra el lead en `customers` (`first_name`/`last_name`, `total_orders = 0`) para que aparezca en el panel admin › Clientes. El descuento real se revalida al pagar con `findValidCoupon` + `new_customer_only` (§9).
- Auto-aplica en checkout: guarda `pitaya-coupon` en localStorage; `pages/checkout/index.vue` lo lee en `onMounted` (además del `?coupon=`).

---

## 11. WhatsApp en carrito abandonado

### Envío manual (admin)
- Botón «💬 WhatsApp» en `apps/admin/pages/carts/index.vue` (visible si el carrito tiene `customer_phone`).
- `POST /api/carts/send-whatsapp` → `apps/admin/server/api/carts/send-whatsapp.post.ts` + `apps/admin/server/utils/whatsapp.ts`.
- Si la Cloud API está configurada envía plantilla; si no, devuelve `waMeUrl` (click-to-chat) y el admin abre WhatsApp con el mensaje precargado.

### Cloud API (Meta / Graph)
- `https://graph.facebook.com/v21.0/{phone_number_id}/messages`, `type: template`, `language: es_MX`, body `{{1}}` = enlace de recuperación.
- Normalización de teléfono a E.164 (52 + 10 dígitos): `normalizeWaPhone`.
- Plantilla requerida: `abandoned_cart_recovery` (es_MX, `{{1}}` para el enlace) aprobada en Meta. Usar token del System User (permanente), no el temporal de 24 h.

### Variables (proyectos tienda Y admin)
- `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (requeridos para envío automático; sin ellas solo email).
- `WHATSAPP_TEMPLATE_NAME` (default `abandoned_cart_recovery`).

---

## 12. Webhook de WhatsApp (mensajes entrantes + botones interactivos)

### Qué hace
- `apps/store/server/api/whatsapp/webhook.get.ts` → handshake de verificación (`hub.mode` / `hub.verify_token` / `hub.challenge`).
- `apps/store/server/api/whatsapp/webhook.post.ts` → recibe `messages`, verifica la firma (opcional) y responde al instante dentro de la ventana de 24h (sin plantillas aprobadas).
- Menú con botones: `track_order` (rastrear pedido), `faq` (dudas frecuentes), `catalog` (catálogo). El rastreo consulta `orders` por `order_number` (`PIT-XXXX`) y devuelve el `fulfillment_status` en español.
- Util compartido en `apps/store/server/utils/whatsapp.ts`: `sendWhatsAppText`, `sendWhatsAppInteractive`, `sendWhatsAppTemplate`, `verifyWhatsAppSignature`.

### Registro en Meta
- URL de callback: `https://www.pitayalab.com.mx/api/whatsapp/webhook`.
- Token de verificación: `WHATSAPP_VERIFY_TOKEN`.
- Suscribir el campo **`messages`** (objeto WhatsApp).

### Variables (Vercel, proyecto tienda)
- `WHATSAPP_VERIFY_TOKEN` (inventado, ej. `openssl rand -hex 32`).
- `WHATSAPP_APP_SECRET` (Secreto de la app en Meta → panel de la app → Configuración → Básica). Recomendado para verificar la firma `X-Hub-Signature-256`; sin él, el webhook procesa sin verificar (solo para pruebas).

---

## 13. Automatización de carritos abandonados (cron)

### Endpoint
- `apps/store/server/api/carts/automation.get.ts` (GET). Vive en el **store** (público), NO en el admin (está detrás de Vercel Authentication y bloquearía el cron).
- Auth: `Authorization: Bearer <CRON_SECRET>`. Sin secreto configurado → 503; header inválido → 401; OK → 200 `{ ok, sent: { reminder, incentive }, errors }`.
- Idempotente gracias a `contacted_stage` (migración 061): `NULL → reminder → incentive`.
- Recordatorio (2 h): carritos `open`/`expired`, `contacted_stage IS NULL`, `created_at <= now-2h`. Empujón final (24 h): `contacted_stage='reminder'`, `created_at <= now-24h`, con cupón `VUELVE10` + WhatsApp si la Cloud API está configurada.
- Render y plantillas duplicados en el store (no puede importar del admin): `apps/store/server/utils/abandonedCartTemplates.ts` + `apps/store/server/utils/whatsapp.ts`. Las plantillas se leen de `site_config.abandoned_cart_emails` (misma fuente que el admin).

### Disparador (IMPORTANTE: Vercel Hobby)
- Vercel Hobby **solo permite crons diarios**; `*/30 * * * *` rompe el build. El bloque `crons` de `apps/store/vercel.json` se quitó por eso.
- Se usa **cron-job.org** (gratis): cada 30 min, GET, header `Authorization: Bearer <CRON_SECRET>`.
- Verificar: `curl -H "Authorization: Bearer <CRON_SECRET>" https://www.pitayalab.com.mx/api/carts/automation`.

### Env vars (Vercel)
- `CRON_SECRET` (solo proyecto tienda). Se genera con `openssl rand -hex 32`.

### Probar sin esperar
- Insertar un carrito de prueba con `created_at = NOW() - INTERVAL '3 hours'` (recordatorio) o `- '25 hours'` + `contacted_stage='reminder'` (empujón final), luego correr el curl autenticado.

---

## 14. Infraestructura y Env Vars por Proyecto

Resumen consolidado por proyecto de Vercel (detalle por módulo en §1-§13).

### Vercel — proyecto TIENDA (`apps/store`)

| Variable | Secreto | Módulo |
|---|---|---|
| `FACEBOOK_PIXEL_ID` / `META_CAPI_ACCESS_TOKEN` | sí | Meta Pixel (§1) |
| `NUXT_PUBLIC_FB_PIXEL_ID` | no | Meta Pixel (§1) |
| `ENVIA_FULFILLMENT_TOKEN` | sí | Envía (§2) |
| `ENVIA_FULFILLMENT_API_BASE` | no | Envía (§2) |
| `ENVIA_FULFILLMENT_COMPANY_ID` / `ENVIA_FULFILLMENT_WAREHOUSE_ID` / `ENVIA_FULFILLMENT_SHOP_ID` | no | Envía (§2) |
| `ENVIA_FULFILLMENT_ENABLED` | no | Envía (§2) — también en admin |
| `SHIPPING_ORIGIN_ZIP` | no | Reglas de envío (§4) |
| `RESEND_API_KEY` | sí | Correos (§7) |
| `ADMIN_API_TOKEN` | sí | Seguridad (§8) — también en admin |
| `WHATSAPP_VERIFY_TOKEN` | sí | Webhook WhatsApp (§12) |
| `WHATSAPP_APP_SECRET` | sí | Webhook WhatsApp (§12) |
| `WHATSAPP_API_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` | sí | WhatsApp (§11) — también en admin |
| `WHATSAPP_TEMPLATE_NAME` | no | WhatsApp (§11) — también en admin |
| `NUXT_PUBLIC_WELCOME_COUPON_CODE` | no | Pop-up (§10) |
| `CRON_SECRET` | sí | Cron (§13) — solo tienda |

### Vercel — proyecto ADMIN (`apps/admin`)

| Variable | Secreto | Módulo |
|---|---|---|
| `ADMIN_API_TOKEN` | sí | Seguridad (§8) |
| `ENVIA_FULFILLMENT_ENABLED` | no | Envía (§2) |
| `WHATSAPP_API_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` | sí | WhatsApp (§11) |
| `WHATSAPP_TEMPLATE_NAME` | no | WhatsApp (§11) |

### Notas de infraestructura
- `.env` local solo aplica en desarrollo; en producción se configura en Vercel → Settings → Environment Variables.
- `ADMIN_API_TOKEN` debe tener **nombre exacto** en ambos proyectos: un typo provoca `503 "Token de admin no configurado en el servidor"` en todos los `/api/admin/*`.
- Panel admin: Deployment Protection → All Deployments + Vercel Authentication (cubre también `/api/*`). La tienda pública **no** debe llevar esa protección.
- Cron: Vercel Hobby solo permite crons diarios → se usa cron-job.org cada 30 min (ver §13).

### Archivos duplicados (sincronización obligatoria)
Regla: Si modificas un archivo duplicado (ej. `whatsapp.ts`, `abandonedCartTemplates.ts`) en `apps/store` o `apps/admin`, verifica y sincroniza obligatoriamente su copia en el otro frente antes de terminar.

Pares exactos:
- `apps/store/server/utils/whatsapp.ts` ↔ `apps/admin/server/utils/whatsapp.ts`
- `apps/store/server/utils/abandonedCartTemplates.ts` ↔ `apps/admin/server/utils/abandonedCartTemplates.ts`

---

## 15. Lealtad (puntos por compra + cupones exclusivos)

### Qué resuelve
Da al cliente recurrente una razón para volver a comprar con **su** correo (puntos → cupones exclusivos) en lugar de crear correos nuevos para reclamar el `BIENVENIDO10` (§10).

### Base de datos (migración `062`)
- `customers.loyalty_points` — saldo vigente.
- `loyalty_transactions` — ledger. `points` positivo al ganar y negativo al canjear. Índice único `(order_id)` con `type='earned'` = idempotencia ante reintentos del webhook de Stripe.
- `loyalty_rewards` — catálogo canjeable (`points_cost`, `discount_type`, `discount_value`, `minimum_order_amount`, `validity_days`, `is_active`). Semilla: Envío gratis (80), $100 (150), 15% (250).
- Funciones SQL: `adjust_loyalty_points(customer_id, delta)` mueve el saldo de forma atómica y nunca lo deja negativo (devuelve `NULL` si no alcanza); `has_prior_purchase(email, phone)` detecta compras previas por correo **o** teléfono normalizado a 10 dígitos.

### Configuración
`site_config.loyalty_config` = `{ enabled, mxn_per_point, min_redeem_points }`. Default `mxn_per_point = 10` (1 punto por cada $10 MXN). Editable en admin › Lealtad.

### Otorgar puntos
`apps/store/server/utils/loyalty.ts` → `awardPointsForOrder()`, llamada desde `apps/store/server/api/checkout/webhook.post.ts` (bloque `⭐ Lealtad`, después de registrar el uso del cupón). Puntos = `floor(total / mxn_per_point)`. Si el `upsertCustomer` falló, crea el cliente para no perder los puntos.

### Consultar y canjear
- Autenticación: **token firmado** (HMAC base64url, mismo formato que el token de reseñas) en `apps/store/server/utils/loyaltyToken.ts`. Se emite en el correo de confirmación como `${SITE_URL}/lealtad?token=...` (vigencia 180 días; cada compra manda uno nuevo). Secreto: `runtimeConfig.loyaltyTokenSecret`, que cae a `REVIEW_TOKEN_SECRET` si `LOYALTY_TOKEN_SECRET` no está definido.
- `POST /api/loyalty/account` (`token`) → saldo, recompensas activas y últimos 20 movimientos. **No** acepta un email suelto (evita enumeración) y **no** devuelve `coupon_code`, números de pedido ni dirección.
- `POST /api/loyalty/redeem` (`token` + `rewardId`) → descuenta puntos y crea un cupón real en `coupons` (`PTS` + 6 chars, `usage_limit=1`, `max_uses_per_customer=1`, vigencia = `validity_days`). Si falla la creación del cupón, devuelve los puntos.
- Página pública `apps/store/pages/lealtad.vue`. Sin token solo muestra la instrucción de abrir el enlace del correo. El cupón canjeado se guarda en `pitaya-coupon` para auto-aplicarse en el checkout (§10).
- El enlace del footer «Programa de puntos» es editable en admin › Sitio Web › Globales › Footer (`footer.loyalty_label` / `footer.loyalty_path`, defaults en `siteDefaults.ts`). Se puede apuntar a la landing informativa del CMS (`/paginas/<slug>`); si `loyalty_path` está vacío, el enlace se oculta. El enlace del correo (`webhook.post.ts`) sigue usando `/lealtad?token=...` fijo.
- **Contenido editable:** los textos visibles (header, bloque sin enlace, pasos «cómo funciona», encabezados de recompensas y bloque «aún no tienes puntos») se leen de `site_config.loyalty_page` con fallback a los defaults del componente. Se editan en admin › Sitio Web › Editar Sitio Web › pestaña **Lealtad** (`apps/admin/pages/site/lealtad.vue` + `apps/admin/components/editor/LoyaltyPageEditor.vue`). La lógica del token/canje permanece fija en código; el paso «Acumula» admite el marcador `{mxn_per_point}` para mostrar el valor vigente. El encabezado incluye `header.validity` (default «Programa vigente a partir del 01 de enero de 2027.») que se muestra como aviso bajo la descripción.

### Número de pedido atómico (migración `063`)
Antes `PIT-XXXX` se calculaba como «lee el último pedido y suma 1» en tres sitios (webhook de Stripe, `b2b/create.post.ts`, `b2b/quote.post.ts`): dos checkouts concurrentes podían chocar contra el `UNIQUE` de `orders.order_number`. Ahora los tres llaman a `rpc('next_order_number')`, que consume una secuencia de Postgres (`order_number_seq`). `nextval()` es atómico. Contrapartida: si un insert falla, el número queda consumido (huecos normales en la numeración). El token de lealtad **no** toca `order_number` ni la creación de órdenes en Envía (`orderIdentifier`).

### Admin
`apps/admin/pages/loyalty/index.vue` + `/api/loyalty/{config,rewards,rewards/[id],transactions}`. La tabla de clientes (`pages/customers`) muestra la columna «Puntos».

### Anti-abuso de `new_customer_only` (§9)
`findValidCoupon(supabaseAdmin, code, subtotal, customerEmail, customerPhone)` ahora además llama a `has_prior_purchase`: bloquea el cupón de bienvenida si ese teléfono ya tiene compras, aunque el correo sea nuevo. El teléfono llega desde `/api/coupons/validate?phone=` y desde `checkout/create.post.ts` (`shippingAddress.phone`); el checkout re-valida el cupón al escribir el teléfono (`pages/checkout/index.vue`).

### Anuncio por newsletter (migración `064`)
Plantilla «Puntos PITAYA» sembrada en `site_config.newsletter_templates` (idempotente por nombre) para enviarse desde admin › Clientes › Enviar newsletter. Es un anuncio genérico del programa: **sin token ni saldo personalizado** (el botón «Ver mis puntos» solo existe en el correo de confirmación, §15 arriba). El envío usa `audience: 'all'` (todos los clientes salvo los dados de baja del newsletter).

El newsletter ahora acepta `ctaLabel` + `ctaUrl` para un **botón estático** (mismo para todos), renderizado al final del cuerpo en `apps/store/server/api/admin/newsletter.post.ts`; la URL se valida contra `^https?://` (bloquea `javascript:`). El modal de Clientes guarda/carga esos campos en las plantillas. El `intro` se escapa como HTML y luego se le aplica un formato ligero: `**negrita**` y `*cursiva*` (los emojis van directo); no se permiten etiquetas crudas. La vista previa del modal usa la misma conversión.

Remitente propio: `email_config.newsletterFromName` / `newsletterFromEmail` (Settings › Correos); si están vacíos, el newsletter usa el remitente transaccional (`fromName`/`fromEmail`). El dominio del remitente debe estar verificado en Resend. El envío también acepta `testEmail` (modo prueba: un solo correo, sin registrar campaña).

### Variables de entorno
Ninguna nueva. El módulo usa `site_config` y las tablas de Supabase.
