<template>
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center justify-between mb-8">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">👥 Clientes</h1>
        <p class="text-sm text-gray-500 mt-1">Gestiona los clientes registrados en la tienda</p>
      </div>
      <div class="flex items-center gap-3">
        <div class="text-sm text-gray-400">
          Total: <span class="font-semibold text-gray-900">{{ customers.length }}</span>
        </div>
        <button
          @click="openNewsletter"
          class="px-4 py-2 rounded-lg border border-primary-200 text-primary-700 hover:bg-primary-50 text-sm font-medium transition-colors"
        >
          ✉️ Enviar newsletter
        </button>
        <button
          @click="openCreate"
          class="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors"
        >
          + Nuevo cliente
        </button>
      </div>
    </div>

    <div v-if="loading" class="text-center py-20 text-gray-400">
      <p class="text-4xl mb-3">⏳</p>
      <p class="text-sm">Cargando clientes...</p>
    </div>

    <div v-else-if="customers.length === 0" class="text-center py-20 text-gray-400">
      <p class="text-4xl mb-3">👥</p>
      <p class="text-sm font-medium text-gray-600">No hay clientes registrados</p>
      <p class="text-xs mt-1">Los clientes aparecerán aquí cuando realicen una compra</p>
    </div>

    <div v-else class="space-y-4">
      <div class="flex items-center gap-2 text-sm">
        <span class="text-gray-500">Newsletter:</span>
        <button
          @click="newsletterFilter = 'all'"
          class="px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors"
          :class="newsletterFilter === 'all' ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'"
        >
          Todos ({{ customers.length }})
        </button>
        <button
          @click="newsletterFilter = 'marketing'"
          class="px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors"
          :class="newsletterFilter === 'marketing' ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'"
        >
          Con marketing ({{ marketingCount }})
        </button>
        <button
          @click="newsletterFilter = 'unsubscribed'"
          class="px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors"
          :class="newsletterFilter === 'unsubscribed' ? 'bg-red-600 text-white border-red-600' : 'bg-white text-red-600 border-red-200 hover:border-red-300'"
        >
          Dados de baja ({{ unsubscribedCount }})
        </button>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50 border-b border-gray-200">
              <tr>
                <th class="text-left px-6 py-3 font-medium text-gray-500">Cliente</th>
                <th class="text-left px-6 py-3 font-medium text-gray-500">Email</th>
                <th class="text-left px-6 py-3 font-medium text-gray-500">Teléfono</th>
                <th class="text-center px-6 py-3 font-medium text-gray-500">Órdenes</th>
                <th class="text-center px-6 py-3 font-medium text-gray-500">Puntos</th>
                <th class="text-right px-6 py-3 font-medium text-gray-500">Total gastado</th>
                <th class="text-right px-6 py-3 font-medium text-gray-500">Registro</th>
                <th class="text-center px-6 py-3 font-medium text-gray-500">Newsletter</th>
                <th class="text-center px-6 py-3 font-medium text-gray-500">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-if="filteredCustomers.length === 0">
                <td colspan="9" class="px-6 py-8 text-center text-gray-400 text-sm">No hay clientes en este filtro.</td>
              </tr>
              <tr v-for="customer in filteredCustomers" :key="customer.id" class="hover:bg-gray-50 transition-colors">
                <td class="px-6 py-4">
                  <div class="font-medium text-gray-900">{{ customer.first_name || customer.last_name ? `${customer.first_name || ''} ${customer.last_name || ''}`.trim() : '—' }}</div>
                  <div v-if="customer.notes" class="text-xs text-gray-400 mt-0.5">{{ customer.notes }}</div>
                </td>
                <td class="px-6 py-4 text-gray-500">{{ customer.email }}</td>
                <td class="px-6 py-4 text-gray-500">{{ customer.phone || '—' }}</td>
                <td class="px-6 py-4 text-center text-gray-900 font-medium">{{ customer.total_orders || 0 }}</td>
                <td class="px-6 py-4 text-center">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold"
                    :class="Number(customer.loyalty_points) > 0 ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'text-gray-400'"
                  >
                    {{ Number(customer.loyalty_points) || 0 }} pts
                  </span>
                </td>
                <td class="px-6 py-4 text-right text-gray-900 font-medium">${{ Number(customer.total_spent || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 }) }} MXN</td>
                <td class="px-6 py-4 text-right text-gray-400 text-xs">
                  {{ new Date(customer.created_at).toLocaleDateString('es-MX') }}
                </td>
                <td class="px-6 py-4 text-center">
                  <span v-if="customer.unsubscribed_at" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                    Baja {{ formatDate(customer.unsubscribed_at) }}
                  </span>
                  <span v-else class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-50 text-green-700 border border-green-200">
                    Activo
                  </span>
                </td>
                <td class="px-6 py-4 text-center">
                  <button
                    @click="openEdit(customer)"
                    class="text-xs font-medium text-primary-600 hover:text-primary-700"
                  >
                    ✏️ Editar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal de edición -->
    <div v-if="editingCustomer" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeEdit"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">Editar cliente</h3>
          <button @click="closeEdit" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form @submit.prevent="saveCustomer" class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Nombre</label>
              <input
                v-model="form.first_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Apellido</label>
              <input
                v-model="form.last_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Email *</label>
            <input
              v-model="form.email"
              type="email"
              required
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Teléfono</label>
            <input
              v-model="form.phone"
              type="tel"
              placeholder="Ej. 33 1234 5678"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Domicilio</label>
            <textarea
              v-model="form.address"
              rows="2"
              placeholder="Calle, número, colonia, ciudad, CP"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Nota</label>
            <textarea
              v-model="form.notes"
              rows="2"
              placeholder="Ej. Venta kit de muestra vía Clip/WhatsApp"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <p v-if="saveError" class="text-xs text-red-600">{{ saveError }}</p>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeEdit"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ saving ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de nuevo cliente -->
    <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeCreate"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">Nuevo cliente</h3>
          <button @click="closeCreate" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form @submit.prevent="saveNewCustomer" class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Nombre</label>
              <input
                v-model="createForm.first_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-600 mb-1">Apellido</label>
              <input
                v-model="createForm.last_name"
                type="text"
                class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Email *</label>
            <input
              v-model="createForm.email"
              type="email"
              required
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Teléfono</label>
            <input
              v-model="createForm.phone"
              type="tel"
              placeholder="Ej. 33 1234 5678"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Domicilio</label>
            <textarea
              v-model="createForm.address"
              rows="2"
              placeholder="Calle, número, colonia, ciudad, CP"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Nota</label>
            <textarea
              v-model="createForm.notes"
              rows="2"
              placeholder="Ej. Venta kit de muestra vía Clip/WhatsApp"
              class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-none"
            ></textarea>
          </div>

          <p v-if="createError" class="text-xs text-red-600">{{ createError }}</p>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeCreate"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="creating"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ creating ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de newsletter -->
    <div v-if="showNewsletterModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40" @click="closeNewsletter"></div>
      <div class="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">✉️ Enviar newsletter</h3>
          <button @click="closeNewsletter" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form @submit.prevent="sendNewsletter" class="space-y-4">
          <!-- Plantillas guardadas -->
          <div class="border border-gray-200 rounded-xl bg-gray-50 p-3 space-y-2">
            <div class="flex items-center gap-2">
              <label class="text-xs font-medium text-gray-600 whitespace-nowrap">Plantilla:</label>
              <select
                v-model="selectedTemplateId"
                @change="loadTemplate"
                class="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none bg-white"
              >
                <option value="">— Seleccionar plantilla —</option>
                <option v-for="t in newsletterTemplates" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
              <button
                type="button"
                @click="deleteSelectedTemplate"
                :disabled="!selectedTemplateId"
                class="px-2.5 py-2 rounded-lg border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 text-sm disabled:opacity-40"
                title="Borrar plantilla seleccionada"
              >
                🗑
              </button>
            </div>
            <div class="flex items-center gap-2">
              <input
                v-model="newTemplateName"
                type="text"
                placeholder="Nombre (ej. Lanzamiento navideño)"
                class="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none bg-white"
              />
              <button
                type="button"
                @click="saveTemplate"
                :disabled="!canSaveTemplate || savingTemplate"
                class="px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-900 text-white text-sm font-medium disabled:opacity-40"
              >
                {{ savingTemplate ? '…' : '💾 Guardar' }}
              </button>
            </div>
            <p v-if="!newsletterTemplates.length" class="text-xs text-gray-400">
              Aún no hay plantillas. Completa el formulario y guárdalo como plantilla para reutilizarlo.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <!-- Columna izquierda: campos -->
            <div class="space-y-4">
              <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Asunto *</label>
                <input
                  v-model="newsletterForm.subject"
                  type="text"
                  required
                  placeholder="Ej. Novedades de diciembre ✨"
                  class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
                />
              </div>

              <EditorImageUrlField
                v-model="newsletterForm.heroImage"
                label="Imagen de portada (opcional)"
                placeholder="Pega una URL o sube una imagen"
              />

              <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Mensaje</label>
                <textarea
                  v-model="newsletterForm.intro"
                  rows="6"
                  placeholder="Escribe el mensaje. Los saltos de línea se respetan."
                  class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none resize-y"
                ></textarea>
                <p class="text-xs text-gray-400 mt-1.5">
                  Formato: <span class="font-mono">**negrita**</span> y <span class="font-mono">*cursiva*</span>. Los emojis se pegan directo ✨
                </p>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-medium text-gray-600 mb-1">Botón (texto)</label>
                  <input
                    v-model="newsletterForm.ctaLabel"
                    type="text"
                    placeholder="Ej. Ir a la tienda"
                    class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-medium text-gray-600 mb-1">Botón (enlace)</label>
                  <input
                    v-model="newsletterForm.ctaUrl"
                    type="text"
                    inputmode="url"
                    placeholder="https://..."
                    class="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Productos destacados</label>
                <div v-if="productsLoading" class="text-xs text-gray-400 py-3">Cargando productos…</div>
                <div v-else class="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  <button
                    v-for="p in availableProducts"
                    :key="p.id"
                    type="button"
                    @click="toggleProduct(p.id)"
                    class="flex items-center gap-2 p-2 rounded-lg border text-left transition-colors"
                    :class="isProductSelected(p.id) ? 'border-primary-400 bg-primary-50' : 'border-gray-200 hover:border-gray-300'"
                  >
                    <img v-if="p.image" :src="p.image" :alt="p.name" class="w-8 h-8 rounded object-cover flex-shrink-0" />
                    <span v-else class="w-8 h-8 rounded bg-gray-100 flex-shrink-0"></span>
                    <span class="flex-1 min-w-0">
                      <span class="flex items-center gap-1">
                        <span class="block text-xs font-medium text-gray-800 truncate">{{ p.name }}</span>
                        <span v-if="p.is_kit" class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200 flex-shrink-0">KIT</span>
                      </span>
                      <span class="block text-xs text-gray-500">{{ formatPrice(p.price) }}</span>
                    </span>
                    <span v-if="isProductSelected(p.id)" class="text-primary-600 text-sm">✓</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Columna derecha: vista previa -->
            <div class="space-y-2">
              <label class="block text-xs font-medium text-gray-600">Vista previa</label>
              <div class="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                <div class="text-xs text-gray-500">
                  <span class="font-semibold text-gray-600">Asunto:</span> {{ newsletterForm.subject || '—' }}
                </div>
                <img v-if="newsletterForm.heroImage" :src="newsletterForm.heroImage" alt="Portada" class="w-full rounded-lg" />
                <div v-if="newsletterForm.intro" class="text-sm text-gray-700" v-html="introPreviewHtml"></div>
                <div v-if="newsletterForm.ctaLabel && newsletterForm.ctaUrl" class="flex justify-center pt-1">
                  <span class="inline-block rounded-full bg-green-700 px-6 py-2 text-sm font-bold text-white">{{ newsletterForm.ctaLabel }}</span>
                </div>
                <div v-if="selectedProducts.length" class="grid grid-cols-2 gap-2">
                  <div v-for="p in selectedProducts" :key="p.id" class="rounded-lg border border-gray-200 bg-white overflow-hidden">
                    <img v-if="p.image" :src="p.image" :alt="p.name" class="w-full h-20 object-cover" />
                    <div v-else class="w-full h-20 bg-gray-100"></div>
                    <div class="p-2">
                      <div class="flex items-center gap-1">
                        <div class="text-xs font-semibold text-gray-800 truncate">{{ p.name }}</div>
                        <span v-if="p.is_kit" class="px-1 py-0.5 rounded bg-amber-50 text-amber-700 text-[9px] font-bold border border-amber-200 flex-shrink-0">KIT</span>
                      </div>
                      <div class="text-xs font-bold text-green-700">{{ formatPrice(p.price) }}</div>
                      <div class="text-[10px] text-green-700 font-semibold mt-1">Ver producto</div>
                    </div>
                  </div>
                </div>
                <div v-if="!newsletterForm.intro && !selectedProducts.length && !newsletterForm.heroImage" class="text-xs text-gray-400">
                  Aquí se verá tu correo.
                </div>
              </div>
            </div>
          </div>

          <!-- Destinatarios -->
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">Destinatarios</label>
            <div class="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                @click="newsletterForm.audience = 'all'"
                class="flex-1 px-3 py-2 rounded-lg border text-sm text-left transition-colors"
                :class="newsletterForm.audience === 'all' ? 'border-primary-400 bg-primary-50 text-primary-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'"
              >
                Todos los clientes
              </button>
              <button
                type="button"
                @click="newsletterForm.audience = 'new'"
                :disabled="!newsletterHistory?.lastCampaign"
                class="flex-1 px-3 py-2 rounded-lg border text-sm text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                :class="newsletterForm.audience === 'new' ? 'border-primary-400 bg-primary-50 text-primary-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'"
              >
                Solo no enviados (última campaña)
              </button>
            </div>
            <p v-if="newsletterHistory?.lastCampaign" class="text-xs text-gray-500 mt-2">
              Última campaña: «{{ newsletterHistory.lastCampaign.subject }}» ·
              {{ formatDate(newsletterHistory.lastCampaign.sent_at || newsletterHistory.lastCampaign.created_at) }} ·
              {{ newsletterHistory.lastCampaign.recipient_count }} enviados
            </p>
            <p v-else class="text-xs text-gray-400 mt-2">Aún no hay campañas enviadas.</p>
          </div>

          <p class="text-xs text-gray-500">
            Se enviará a <strong class="text-gray-700">{{ audiencePreviewCount ?? '—' }}</strong> clientes
            <template v-if="newsletterForm.audience === 'new'">que no recibieron la última campaña</template>
            <template v-else>con correo registrado</template>
            (los dados de baja se omiten). Cada correo incluye enlace de baja.
          </p>

          <p v-if="newsletterError" class="text-xs text-red-600">{{ newsletterError }}</p>
          <p v-if="newsletterResult" class="text-xs text-green-700">{{ newsletterResult }}</p>

          <div class="flex gap-2 pt-1">
            <input
              v-model="testEmail"
              type="email"
              placeholder="Correo de prueba (envío individual)"
              class="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none"
            />
            <button
              type="button"
              @click="sendNewsletterTest"
              :disabled="sendingNewsletter || !testEmail.trim()"
              class="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-40"
            >
              Enviar prueba
            </button>
          </div>

          <div class="flex gap-2 pt-2">
            <button
              type="button"
              @click="closeNewsletter"
              class="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="sendingNewsletter"
              class="flex-1 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ sendingNewsletter ? 'Enviando...' : 'Enviar' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
useSeoMeta({ title: 'Clientes | Panel Administrativo | PITAYA LAB' })

const loading = ref(true)
const customers = ref([])

// ---------- Filtro newsletter ----------
const newsletterFilter = ref('all') // 'all' | 'marketing' | 'unsubscribed'
const unsubscribedCount = computed(() => customers.value.filter(c => c.unsubscribed_at).length)
const marketingCount = computed(() => customers.value.filter(c => !c.unsubscribed_at).length)
const filteredCustomers = computed(() => {
  if (newsletterFilter.value === 'unsubscribed') return customers.value.filter(c => c.unsubscribed_at)
  if (newsletterFilter.value === 'marketing') return customers.value.filter(c => !c.unsubscribed_at)
  return customers.value
})

// ---------- Edición ----------
const editingCustomer = ref(null)
const form = reactive({ first_name: '', last_name: '', email: '', phone: '', address: '', notes: '' })
const originalAddress = ref('')
const saving = ref(false)
const saveError = ref('')

// ---------- Creación ----------
const showCreateModal = ref(false)
const createForm = reactive({ first_name: '', last_name: '', email: '', phone: '', address: '', notes: '' })
const creating = ref(false)
const createError = ref('')

// ---------- Newsletter ----------
const showNewsletterModal = ref(false)
const newsletterForm = reactive({ subject: '', intro: '', heroImage: '', productIds: [], audience: 'all', ctaLabel: '', ctaUrl: '' })
const testEmail = ref('')
const sendingNewsletter = ref(false)
const newsletterError = ref('')
const newsletterResult = ref('')
const availableProducts = ref([])
const productsLoading = ref(false)
const newsletterHistory = ref(null)

const newsletterTemplates = ref([])
const selectedTemplateId = ref('')
const newTemplateName = ref('')
const savingTemplate = ref(false)

const canSaveTemplate = computed(() => newTemplateName.value.trim() && newsletterForm.subject.trim())

const newsletterRecipients = computed(() =>
  customers.value.filter(c => c.email && !c.unsubscribed_at).length
)

const selectedProducts = computed(() =>
  newsletterForm.productIds
    .map(id => availableProducts.value.find(p => p.id === id))
    .filter(Boolean)
)

function escapeIntroHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const introPreviewHtml = computed(() =>
  newsletterForm.intro
    .split(/\r?\n/)
    .map((line) => {
      if (!line) return '<div style="height:10px;"></div>'
      const formatted = escapeIntroHtml(line)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      return `<p style="margin:0 0 8px;">${formatted}</p>`
    })
    .join('')
)

const audiencePreviewCount = computed(() => {
  if (newsletterForm.audience === 'new') return newsletterHistory.value?.newSinceLastCount ?? null
  return newsletterRecipients.value
})

function formatPrice(n) {
  return `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
}

async function loadAvailableProducts() {
  if (availableProducts.value.length || productsLoading.value) return
  productsLoading.value = true
  try {
    const res = await $fetch('/api/products/list')
    availableProducts.value = (Array.isArray(res) ? res : res?.products || []).filter(p => p.is_active !== false)
  } catch (e) {
    console.error('Error cargando productos:', e)
  } finally {
    productsLoading.value = false
  }
}

async function loadNewsletterHistory() {
  try {
    newsletterHistory.value = await $fetch('/api/customers/newsletter-history')
  } catch (e) {
    console.error('Error cargando historial de newsletter:', e)
    newsletterHistory.value = null
  }
}

async function loadNewsletterTemplates() {
  try {
    const res = await $fetch('/api/customers/newsletter-templates')
    newsletterTemplates.value = res?.templates || []
  } catch (e) {
    console.error('Error cargando plantillas de newsletter:', e)
    newsletterTemplates.value = []
  }
}

function loadTemplate() {
  const t = newsletterTemplates.value.find(x => x.id === selectedTemplateId.value)
  if (!t) return
  newsletterForm.subject = t.subject || ''
  newsletterForm.intro = t.intro || ''
  newsletterForm.heroImage = t.heroImage || ''
  newsletterForm.productIds = Array.isArray(t.productIds) ? [...t.productIds] : []
  newsletterForm.ctaLabel = t.ctaLabel || ''
  newsletterForm.ctaUrl = t.ctaUrl || ''
}

async function persistNewsletterTemplates() {
  await $fetch('/api/site/config', {
    method: 'PUT',
    body: { entries: [{ key: 'newsletter_templates', value: newsletterTemplates.value }] },
  })
}

async function saveTemplate() {
  if (!canSaveTemplate.value) return
  savingTemplate.value = true
  try {
    const t = {
      id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
      name: newTemplateName.value.trim(),
      subject: newsletterForm.subject,
      intro: newsletterForm.intro,
      heroImage: newsletterForm.heroImage,
      productIds: [...newsletterForm.productIds],
      ctaLabel: newsletterForm.ctaLabel,
      ctaUrl: newsletterForm.ctaUrl,
    }
    newsletterTemplates.value.push(t)
    await persistNewsletterTemplates()
    newTemplateName.value = ''
    selectedTemplateId.value = t.id
  } catch (e) {
    alert('No se pudo guardar la plantilla: ' + (e?.data?.message || e?.message))
  } finally {
    savingTemplate.value = false
  }
}

async function deleteSelectedTemplate() {
  if (!selectedTemplateId.value) return
  if (!confirm('¿Borrar esta plantilla?')) return
  newsletterTemplates.value = newsletterTemplates.value.filter(x => x.id !== selectedTemplateId.value)
  selectedTemplateId.value = ''
  try {
    await persistNewsletterTemplates()
  } catch (e) {
    alert('No se pudo borrar la plantilla: ' + (e?.data?.message || e?.message))
  }
}

function toggleProduct(id) {
  const i = newsletterForm.productIds.indexOf(id)
  if (i === -1) newsletterForm.productIds.push(id)
  else newsletterForm.productIds.splice(i, 1)
}

function isProductSelected(id) {
  return newsletterForm.productIds.includes(id)
}

function openNewsletter() {
  newsletterForm.subject = ''
  newsletterForm.intro = ''
  newsletterForm.heroImage = ''
  newsletterForm.productIds = []
  newsletterForm.audience = 'all'
  newsletterForm.ctaLabel = ''
  newsletterForm.ctaUrl = ''
  newsletterError.value = ''
  newsletterResult.value = ''
  selectedTemplateId.value = ''
  newTemplateName.value = ''
  testEmail.value = ''
  showNewsletterModal.value = true
  loadAvailableProducts()
  loadNewsletterHistory()
  loadNewsletterTemplates()
}

function closeNewsletter() {
  showNewsletterModal.value = false
  sendingNewsletter.value = false
  newsletterError.value = ''
  newsletterResult.value = ''
}

function newsletterPayload(testEmailValue = '') {
  return {
    subject: newsletterForm.subject,
    intro: newsletterForm.intro,
    heroImage: newsletterForm.heroImage,
    productIds: newsletterForm.productIds,
    audience: newsletterForm.audience,
    ctaLabel: newsletterForm.ctaLabel,
    ctaUrl: newsletterForm.ctaUrl,
    testEmail: testEmailValue,
  }
}

async function sendNewsletter() {
  await doSendNewsletter(newsletterPayload())
}

async function sendNewsletterTest() {
  const value = testEmail.value.trim()
  if (!value) return
  await doSendNewsletter(newsletterPayload(value))
}

async function doSendNewsletter(body) {
  sendingNewsletter.value = true
  newsletterError.value = ''
  newsletterResult.value = ''
  try {
    const res = await $fetch('/api/customers/newsletter', {
      method: 'POST',
      body,
    })
    if (res?.sent) {
      newsletterResult.value = res.test
        ? `✅ Prueba enviada a ${body.testEmail}.`
        : `✅ Enviado a ${res.count} de ${res.total} clientes.`
      if (res.errors?.length) {
        newsletterResult.value += ` (${res.errors.length} fallos)`
      }
    } else {
      newsletterError.value = res?.error || 'No se pudo enviar la newsletter'
    }
  } catch (e) {
    newsletterError.value = e?.data?.message || e?.message || 'Error enviando la newsletter'
  } finally {
    sendingNewsletter.value = false
  }
}

// Convierte shipping_address (JSONB) a un texto plano para el formulario.
// Soporta tanto direcciones planas ({ line1 }) como anidadas de Stripe ({ address: {...} }).
function flatAddress(customer) {
  const raw = customer?.shipping_address
  if (!raw) return ''
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return '' }
  }
  const addr = data.address || data
  return [addr.line1, addr.line2, addr.city, addr.state, addr.postal_code]
    .filter(Boolean)
    .join(', ')
}

function openEdit(customer) {
  editingCustomer.value = customer
  form.first_name = customer.first_name || ''
  form.last_name = customer.last_name || ''
  form.email = customer.email || ''
  form.phone = customer.phone || ''
  form.address = flatAddress(customer)
  form.notes = customer.notes || ''
  originalAddress.value = form.address
  saveError.value = ''
}

function closeEdit() {
  editingCustomer.value = null
  saving.value = false
  saveError.value = ''
}

async function saveCustomer() {
  if (!editingCustomer.value) return
  saving.value = true
  saveError.value = ''
  try {
    const body = {
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      phone: form.phone,
      notes: form.notes,
    }
    // Solo envía domicilio si cambió (evita aplanar direcciones de Stripe intactas).
    if (form.address !== originalAddress.value) body.address = form.address

    const res = await $fetch(`/api/customers/${editingCustomer.value.id}`, {
      method: 'PUT',
      body,
    })
    if (res?.customer) {
      const idx = customers.value.findIndex(c => c.id === res.customer.id)
      if (idx !== -1) customers.value[idx] = res.customer
    }
    closeEdit()
  } catch (e) {
    saveError.value = e?.data?.message || e?.message || 'Error al guardar el cliente'
  } finally {
    saving.value = false
  }
}

function openCreate() {
  createForm.first_name = ''
  createForm.last_name = ''
  createForm.email = ''
  createForm.phone = ''
  createForm.address = ''
  createForm.notes = ''
  createError.value = ''
  showCreateModal.value = true
}

function closeCreate() {
  showCreateModal.value = false
  creating.value = false
  createError.value = ''
}

async function saveNewCustomer() {
  creating.value = true
  createError.value = ''
  try {
    const res = await $fetch('/api/customers', {
      method: 'POST',
      body: {
        first_name: createForm.first_name,
        last_name: createForm.last_name,
        email: createForm.email,
        phone: createForm.phone,
        address: createForm.address,
        notes: createForm.notes,
      },
    })
    if (res?.customer) {
      customers.value.unshift(res.customer)
    }
    closeCreate()
  } catch (e) {
    createError.value = e?.data?.message || e?.message || 'Error al crear el cliente'
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  try {
    const res = await $fetch('/api/customers')
    customers.value = res?.customers || []
  } catch (e) {
    console.error('Error cargando clientes:', e)
  } finally {
    loading.value = false
  }
})
</script>
