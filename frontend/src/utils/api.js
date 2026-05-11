import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  timeout: 30000,
  paramsSerializer: (params) => {
    const parts = []
    for (const [key, val] of Object.entries(params)) {
      if (Array.isArray(val)) {
        val.forEach(v => parts.push(`${encodeURIComponent(key)}[]=${encodeURIComponent(v)}`))
      } else if (val !== undefined && val !== null) {
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(val)}`)
      }
    }
    return parts.join('&')
  },
})

// Request interceptor — attach token
api.interceptors.request.use((config) => {
  const isCxRequest = String(config.url || '').includes('/public/cx/')
  const token = localStorage.getItem('auth_token')

  // Let the browser set multipart boundaries for FormData uploads.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    if (config.headers) {
      delete config.headers['Content-Type']
      delete config.headers['content-type']
    }
  }

  if (token && !isCxRequest) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response interceptor — handle auth errors
// IMPORTANT: never redirect away from the mobile selfie capture page
const SKIP_REDIRECT_PATHS = ['/kyc/mobile-selfie']

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const isCxRequest = String(err.config?.url || '').includes('/public/cx/')
      if (!isCxRequest) {
        localStorage.removeItem('auth_token')
        localStorage.removeItem('auth_user')
      }

      const onSkipPage = SKIP_REDIRECT_PATHS.some((p) => window.location.pathname.startsWith(p))
      const onCxPage = window.location.pathname.startsWith('/customer')

      if (!onSkipPage && !onCxPage && !isCxRequest) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api
