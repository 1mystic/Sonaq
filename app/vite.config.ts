import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { importScripts: ['share-sw.js'] },
      manifest: {
        name: 'Sonaq · Vocal Coach',
        short_name: 'Sonaq',
        theme_color: '#0C0D11',
        background_color: '#0C0D11',
        description: 'Adaptive vocal coach: train pitch, range and breath with short, shame-free practice.',
        categories: ['education', 'music'],
        display: 'standalone',
        orientation: 'portrait',
        share_target: {
          action: './share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'audio', accept: ['audio/*', '.mp3', '.m4a', '.wav', '.ogg', '.flac'] }] },
        },
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
})
