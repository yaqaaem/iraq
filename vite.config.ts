import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [],
      manifest: {
        id: '/',
        name: 'عراقیار — همه چیز برای زندگی در عراق',
        short_name: 'عراقیار',
        description: 'ابزارهای کاربردی، نرخ ارز و طلا، رجیستری گوشی، راهنمای اقامت، اوقات شرعی و پیوندهای رسمی ایرانیان مقیم عراق و طلاب نجف.',
        theme_color: '#f7f5f0',
        background_color: '#f7f5f0',
        display: 'standalone',
        dir: 'rtl',
        lang: 'fa',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/data\//,
          /^\/p\//,
          /^\/sitemap.*\.xml$/,
          /^\/robots\.txt$/,
          /^\/rss\.xml$/,
          /^\/llms\.txt$/,
          /^\/404\.html$/,
          /^\/admin\//,
          /^\/vault\//,
          /^\/bookmarks\//,
          /^\/settings\//,
        ],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        globIgnores: [
          '**/assets/aistudio/**',
          '**/admin/**',
          '**/vault/**',
          '**/bookmarks/**',
          '**/settings/**',
          '**/404.html',
          '**/data/rates.json',
          '**/*.woff',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https?:\/\/[^/]+\/(?:admin|vault|bookmarks|settings)(?:\/|$)/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^https:\/\/(?:firestore|identitytoolkit|securetoken)\.googleapis\.com\//i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/api\/(?:health|stats|dev-export|admin|auth|user)|\/api\/.*refresh=1/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/data\/rates\.json(\?.*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'iraqyar-live-rates',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 60 * 60 * 6,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/api\/(?:rates|rates-history|gold-live|flight-deals|weather-aqi)(?:\?.*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'iraqyar-public-market-cache',
              networkTimeoutSeconds: 6,
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 6,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/api\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/data\/.*\.json(\?.*)?$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'iraqyar-static-data',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: false,
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/firebase/') || id.includes('node_modules/@firebase/')) {
            return 'vendor-firebase';
          }
          if (id.includes('node_modules/pdf-lib/') || id.includes('node_modules/pdfjs-dist/')) {
            return 'vendor-pdf';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
});
