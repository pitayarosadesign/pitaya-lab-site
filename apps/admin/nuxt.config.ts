// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'
import { config } from 'dotenv'
import { resolve } from 'path'

// Cargar variables del .env raíz para workspaces
config({ path: resolve(__dirname, '../../.env') })

export default defineNuxtConfig({
  compatibilityDate: '2025-06-01',

  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      title: 'Panel Administrativo | PITAYA LAB',
      meta: [
        { name: 'robots', content: 'noindex, nofollow' }
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'apple-touch-icon', href: '/favicon.png' }
      ]
    }
  },

  css: ['~/assets/css/admin.css'],

  runtimeConfig: {
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY || '',
      stripePublishableKey: process.env.NUXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
      storeUrl: process.env.NUXT_PUBLIC_STORE_URL || 'https://www.pitayalab.com.mx',
      whatsappNumber: process.env.NUXT_PUBLIC_WHATSAPP_NUMBER || '523333856064',
    },
    supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY || '',
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    skydropxApiKey: process.env.SKYDROPX_API_KEY || '',
    enviaFulfillmentToken: process.env.ENVIA_FULFILLMENT_TOKEN || '',
    enviaFulfillmentApiBase: process.env.ENVIA_FULFILLMENT_API_BASE || 'https://apifulfillment.envia.com',
    enviaFulfillmentCompanyId: process.env.ENVIA_FULFILLMENT_COMPANY_ID || '',
    enviaFulfillmentWarehouseId: process.env.ENVIA_FULFILLMENT_WAREHOUSE_ID || '',
    enviaFulfillmentShopId: process.env.ENVIA_FULFILLMENT_SHOP_ID || '',
    enviaFulfillmentEnabled: process.env.ENVIA_FULFILLMENT_ENABLED || 'false',
    // 🔐 Token compartido con el store para proteger /api/admin/*
    adminApiToken: process.env.ADMIN_API_TOKEN || '',
    // 💬 WhatsApp Cloud API (envío automático de carrito abandonado)
    whatsappApiToken: process.env.WHATSAPP_API_TOKEN || '',
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    whatsappTemplateName: process.env.WHATSAPP_TEMPLATE_NAME || 'abandoned_cart_recovery',
    // 🤖 IA para redacción de textos (DeepSeek, OpenAI-compatible)
    deepseekApiKey: process.env.DEEPSEEK_API_KEY || '',
  },

  modules: [],

  vite: {
    plugins: [
      tailwindcss()
    ],
    optimizeDeps: {
      include: [
        '@supabase/supabase-js',
      ]
    }
  },

  nitro: {
    prerender: {
      routes: ['/login']
    }
  }
})
