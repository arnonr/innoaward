import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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

const allowedHosts = process.env.VITE_ALLOWED_HOSTS
  ? process.env.VITE_ALLOWED_HOSTS.split(',').map((h) => h.trim()).filter(Boolean)
  : ['localhost', '127.0.0.1']

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
}

// https://vite.dev/config/
export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    injectAbsoluteOgUrls(),
  ],
  server: {
    allowedHosts,
    headers: securityHeaders,
  },
  preview: {
    allowedHosts,
    headers: securityHeaders,
  },
})
