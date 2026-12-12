import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const siteOrigin = (process.env.VITE_SITE_URL || 'https://technopark.kmutnb.ac.th').replace(/\/+$/, '')
const trimmedBase = (process.env.VITE_BASE_PATH || '/innoawards/').replace(/^\/+|\/+$/g, '')
const basePath = trimmedBase ? `/${trimmedBase}/` : '/'

function injectAbsoluteOgUrls() {
  const canonicalUrl = `${siteOrigin}${basePath}`
  const ogImageUrl = `${siteOrigin}${basePath}technopark-bg.jpg`

  return {
    name: 'inject-absolute-og-urls',
    transformIndexHtml(html) {
      return html
        .replace(/(<meta\b[^>]*\bproperty="og:url"[^>]*\bcontent=")[^"]*(")/i, `$1${canonicalUrl}$2`)
        .replace(/(<meta\b[^>]*\bproperty="og:image"[^>]*\bcontent=")[^"]*(")/i, `$1${ogImageUrl}$2`)
        .replace(/(<meta\b[^>]*\bname="twitter:image"[^>]*\bcontent=")[^"]*(")/i, `$1${ogImageUrl}$2`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    injectAbsoluteOgUrls(),
  ],
  server: {
    // Allow temporary external preview URLs such as ngrok during development.
    allowedHosts: true,
  },
})
