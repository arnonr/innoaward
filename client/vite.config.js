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

function hardenProductionCsp(isBuild) {
  return {
    name: 'harden-production-csp',
    transformIndexHtml(html) {
      if (!isBuild) return html
      return html.replace(
        /(<meta\b[^>]*\bhttp-equiv="Content-Security-Policy"[^>]*\bcontent=")([^"]*)(")/i,
        (_, prefix, content, suffix) => {
          const cleaned = content
            .replace(/\s*http:\/\/localhost:3001\b/g, '')
            .replace(/\s{2,}/g, ' ')
            .trim()
          return `${prefix}${cleaned}${suffix}`
        }
      )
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
export default defineConfig(({ command }) => ({
  base: basePath,
  plugins: [
    react(),
    injectAbsoluteOgUrls(),
    hardenProductionCsp(command === 'build'),
  ],
  server: {
    allowedHosts,
    headers: securityHeaders,
  },
  preview: {
    allowedHosts,
    headers: securityHeaders,
  },
}))
