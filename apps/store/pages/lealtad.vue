<template>
  <div class="min-h-screen">
    <!-- Header -->
    <section class="relative py-20 bg-gradient-to-b from-amber-50 to-white overflow-hidden">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="max-w-3xl mx-auto text-center">
          <span class="text-amber-600 font-semibold text-sm uppercase tracking-wider">Pitaya Lab · Lealtad</span>
          <h1 class="text-4xl md:text-5xl font-serif font-bold text-earth-900 mt-3 mb-6">
            Tus puntos,
            <span class="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-primary-600">tu recompensa</span>
          </h1>
          <p class="text-lg text-earth-600 leading-relaxed">
            Acumula puntos en cada compra y cámbialos por cupones exclusivos para tus siguientes pedidos.
          </p>
        </div>
      </div>
    </section>

    <section class="pb-20">
      <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">

        <!-- Sin token: el acceso llega por el correo de confirmación -->
        <div v-if="!token" class="bg-white rounded-2xl border border-earth-100 p-6 sm:p-8 text-center">
          <p class="text-4xl mb-3">🔗</p>
          <h2 class="text-lg font-serif font-bold text-earth-900">Abre tu enlace personal</h2>
          <p class="mx-auto mt-2 max-w-md text-sm text-earth-600">
            Para ver tus puntos y canjearlos, entra desde el botón
            <span class="font-medium text-earth-900">«Ver mis puntos»</span>
            que viene en el correo de confirmación de tu último pedido.
          </p>
          <p class="mx-auto mt-3 max-w-md text-xs text-earth-400">
            Ese enlace es personal y caduca a los 180 días; cada compra te manda uno nuevo.
          </p>
          <NuxtLink
            to="/catalog"
            class="mt-6 inline-block rounded-xl bg-primary-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-primary-800"
          >
            Ver fragancias
          </NuxtLink>
        </div>

        <!-- Token presente: resumen de puntos -->
        <div v-else-if="error && !account" class="bg-white rounded-2xl border border-earth-100 p-6 sm:p-8 text-center">
          <p class="text-4xl mb-3">⚠️</p>
          <h2 class="text-lg font-serif font-bold text-earth-900">No pudimos abrir tu enlace</h2>
          <p class="mx-auto mt-2 max-w-md text-sm text-earth-600">{{ message }}</p>
          <NuxtLink
            to="/catalog"
            class="mt-6 inline-block rounded-xl bg-primary-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-primary-800"
          >
            Ver fragancias
          </NuxtLink>
        </div>

        <div v-else-if="!account" class="bg-white rounded-2xl border border-earth-100 p-10 text-center">
          <p class="text-sm text-earth-500">Cargando tus puntos…</p>
        </div>

        <div v-else class="space-y-6">
          <div class="rounded-2xl bg-gradient-to-r from-primary-900 to-primary-700 p-6 sm:p-8 text-white">
            <p class="text-[11px] uppercase tracking-[0.2em] text-white/70">Tu saldo</p>
            <p class="mt-2 font-serif text-4xl font-bold">{{ account.points }} <span class="text-lg font-normal">puntos</span></p>
            <p class="mt-2 text-xs text-white/70">
              Acumulas 1 punto por cada ${{ account.mxn_per_point }} MXN en cada pedido pagado.
            </p>
            <p v-if="account.email" class="mt-3 text-[11px] text-white/60">Cuenta: {{ account.email }}</p>
          </div>

          <!-- No encontrado -->
          <div v-if="!account.found" class="bg-white rounded-2xl border border-earth-100 p-6 sm:p-8 text-center">
            <p class="text-4xl mb-3">🍇</p>
            <h3 class="text-lg font-serif font-bold text-earth-900 mb-2">Aún no tienes puntos acumulados</h3>
            <p class="text-sm text-earth-600">
              Tus puntos aparecerán aquí en cuanto se acredite tu primer pedido pagado.
            </p>
            <NuxtLink
              to="/catalog"
              class="mt-5 inline-block rounded-xl bg-primary-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-primary-800"
            >
              Ver fragancias
            </NuxtLink>
          </div>

          <template v-else>
            <!-- Recompensas -->
            <div class="bg-white rounded-2xl border border-earth-100 p-6 sm:p-8">
              <h2 class="text-lg font-serif font-bold text-earth-900">Cupones exclusivos</h2>
              <p class="mt-1 text-sm text-earth-600">Canjea tus puntos por estos descuentos.</p>

              <div v-if="(account.rewards || []).length" class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  v-for="reward in account.rewards"
                  :key="reward.id"
                  class="rounded-xl border p-4 flex flex-col"
                  :class="canAfford(reward) ? 'border-earth-200' : 'border-earth-100 opacity-60'"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <p class="font-semibold text-earth-900">{{ reward.name }}</p>
                      <p v-if="reward.description" class="mt-1 text-xs text-earth-500">{{ reward.description }}</p>
                    </div>
                    <span class="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      {{ reward.points_cost }} pts
                    </span>
                  </div>

                  <p class="mt-3 text-xs text-earth-500">
                    <span v-if="Number(reward.minimum_order_amount) > 0">
                      Compra mínima de ${{ formatMoney(reward.minimum_order_amount) }} MXN ·
                    </span>
                    Válido {{ reward.validity_days }} días
                  </p>

                  <button
                    v-if="redeemingRewardId !== reward.id"
                    @click="startRedeem(reward)"
                    :disabled="!canAfford(reward)"
                    class="mt-4 w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
                    :class="canAfford(reward)
                      ? 'border-primary-900 bg-primary-900 text-white hover:bg-primary-800'
                      : 'border-earth-200 bg-white text-earth-400'"
                  >
                    {{ canAfford(reward) ? 'Canjear' : `Te faltan ${reward.points_cost - account.points} pts` }}
                  </button>

                  <!-- Confirmación del canje -->
                  <div v-else class="mt-4 space-y-2">
                    <p class="text-xs text-earth-600">
                      Se descontarán <span class="font-semibold">{{ reward.points_cost }} puntos</span> y
                      te entregaremos un cupón de un solo uso.
                    </p>
                    <div class="flex gap-2">
                      <button
                        @click="confirmRedeem(reward)"
                        :disabled="redeeming"
                        class="flex-1 rounded-lg bg-primary-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-primary-800 disabled:opacity-50"
                      >
                        {{ redeeming ? 'Canjeando…' : 'Confirmar canje' }}
                      </button>
                      <button
                        @click="cancelRedeem"
                        :disabled="redeeming"
                        class="rounded-lg border border-earth-200 px-3 py-2 text-xs font-medium text-earth-600 transition hover:bg-earth-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <p v-else class="mt-5 text-sm text-earth-500">
                Pronto tendremos recompensas disponibles.
              </p>

              <p v-if="redeemMessage" class="mt-4 text-sm" :class="redeemError ? 'text-red-600' : 'text-earth-600'">
                {{ redeemMessage }}
              </p>
            </div>

            <!-- Cupón recién generado -->
            <div v-if="generatedCode" class="rounded-2xl border border-dashed border-earth-300 bg-white/70 px-4 py-6 text-center">
              <p class="text-[11px] uppercase tracking-[0.2em] text-earth-500">Tu cupón exclusivo</p>
              <p class="mt-2 font-mono text-2xl font-semibold tracking-[0.18em] text-primary-900">{{ generatedCode }}</p>
              <button
                @click="copyCode"
                class="mt-3 text-xs font-medium text-earth-600 underline underline-offset-4 transition hover:text-primary-900"
              >
                {{ copied ? '✓ Copiado' : 'Copiar código' }}
              </button>
              <NuxtLink
                to="/catalog"
                class="mt-5 block rounded-xl bg-primary-900 py-3 text-sm font-medium tracking-wide text-white transition hover:bg-primary-800"
              >
                Usarlo en mi compra
              </NuxtLink>
              <p class="mt-3 text-[11px] text-earth-400">Válido en un solo pedido.</p>
            </div>

            <!-- Historial -->
            <div v-if="(account.transactions || []).length" class="bg-white rounded-2xl border border-earth-100 p-6 sm:p-8">
              <h2 class="text-lg font-serif font-bold text-earth-900">Movimientos</h2>
              <ul class="mt-4 divide-y divide-earth-100">
                <li v-for="tx in account.transactions" :key="tx.id" class="flex items-center justify-between gap-4 py-3">
                  <div class="min-w-0">
                    <p class="truncate text-sm text-earth-800">{{ tx.description || labelForType(tx.type) }}</p>
                    <p class="text-xs text-earth-400">{{ formatDate(tx.created_at) }}</p>
                  </div>
                  <span
                    class="shrink-0 text-sm font-semibold"
                    :class="tx.points >= 0 ? 'text-green-600' : 'text-earth-500'"
                  >
                    {{ tx.points >= 0 ? '+' : '' }}{{ tx.points }} pts
                  </span>
                </li>
              </ul>
            </div>
          </template>
        </div>

        <!-- Cómo funciona -->
        <div class="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="rounded-2xl border border-earth-100 bg-white p-5">
            <p class="text-2xl">1</p>
            <p class="mt-2 text-sm font-semibold text-earth-900">Compra con tu correo</p>
            <p class="mt-1 text-xs text-earth-500">Cada pedido pagado suma puntos automáticamente.</p>
          </div>
          <div class="rounded-2xl border border-earth-100 bg-white p-5">
            <p class="text-2xl">2</p>
            <p class="mt-2 text-sm font-semibold text-earth-900">Acumula</p>
            <p class="mt-1 text-xs text-earth-500">
              1 punto por cada ${{ account?.mxn_per_point || 10 }} MXN de tu compra.
            </p>
          </div>
          <div class="rounded-2xl border border-earth-100 bg-white p-5">
            <p class="text-2xl">3</p>
            <p class="mt-2 text-sm font-semibold text-earth-900">Canjea</p>
            <p class="mt-1 text-xs text-earth-500">Recibe un cupón exclusivo de un solo uso.</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
useSeoMeta({
  title: 'Puntos y recompensas | PITAYA LAB',
  description: 'Acumula puntos en cada compra y cámbialos por cupones exclusivos para tus siguientes pedidos.',
})

const COUPON_KEY = 'pitaya-coupon'

const route = useRoute()
const token = ref(String(route.query.token || '').trim())

const account = ref(null)
const loading = ref(false)
const message = ref('')
const error = ref(false)

const redeemingRewardId = ref('')
const redeeming = ref(false)
const redeemMessage = ref('')
const redeemError = ref(false)
const generatedCode = ref('')
const copied = ref(false)

onMounted(() => {
  if (token.value) loadAccount()
})

// Un enlace distinto (otro correo) recarga el resumen.
watch(() => route.query.token, (value) => {
  const next = String(value || '').trim()
  if (next === token.value) return
  token.value = next
  account.value = null
  generatedCode.value = ''
  redeemMessage.value = ''
  if (next) loadAccount()
})

async function loadAccount() {
  if (!token.value) return
  loading.value = true
  error.value = false
  message.value = ''
  generatedCode.value = ''
  redeemMessage.value = ''
  redeemingRewardId.value = ''

  try {
    const res = await $fetch('/api/loyalty/account', {
      method: 'POST',
      body: { token: token.value },
    })
    account.value = res
  } catch (e) {
    account.value = null
    error.value = true
    message.value = e?.data?.message || 'No se pudo consultar tu saldo de puntos'
  } finally {
    loading.value = false
  }
}

function canAfford(reward) {
  if (!account.value?.found) return false
  if (account.value.min_redeem_points && account.value.points < account.value.min_redeem_points) return false
  return Number(account.value.points) >= Number(reward.points_cost)
}

function startRedeem(reward) {
  redeemingRewardId.value = reward.id
  redeemMessage.value = ''
  redeemError.value = false
}

function cancelRedeem() {
  redeemingRewardId.value = ''
  redeemMessage.value = ''
  redeemError.value = false
}

async function confirmRedeem(reward) {
  redeeming.value = true
  redeemMessage.value = ''
  redeemError.value = false

  try {
    const res = await $fetch('/api/loyalty/redeem', {
      method: 'POST',
      body: { token: token.value, rewardId: reward.id },
    })
    // Deja el cupón listo para aplicarse en el checkout.
    try {
      localStorage.setItem(COUPON_KEY, res.code)
    } catch {
      // sin localStorage: el código igual se muestra en pantalla.
    }
    // Refresca el saldo; el código generado se conserva tras recargar.
    const code = res.code
    await loadAccount()
    generatedCode.value = code
  } catch (e) {
    redeemError.value = true
    redeemMessage.value = e?.data?.message || 'No se pudo canjear la recompensa'
  } finally {
    redeeming.value = false
  }
}

function copyCode() {
  if (!navigator.clipboard || !generatedCode.value) return
  navigator.clipboard.writeText(generatedCode.value).then(() => {
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  }).catch(() => {})
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
}

function labelForType(type) {
  if (type === 'earned') return 'Puntos por compra'
  if (type === 'redeemed') return 'Canje de recompensa'
  return 'Ajuste de puntos'
}
</script>
