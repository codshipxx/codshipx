let scriptPromise = null

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    let s = document.getElementById('gsi-script')
    if (!s) {
      s = document.createElement('script')
      s.id = 'gsi-script'
      s.src = 'https://accounts.google.com/gsi/client'
      s.async = true
      s.defer = true
      document.head.appendChild(s)
    }

    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Failed to load Google Identity script'))

    if (window.google?.accounts?.id) resolve()
  })

  return scriptPromise
}

function ensureInitialized(clientId) {
  if (!window.__codshipx_gsi_initialized || window.__codshipx_gsi_client_id !== clientId) {
    window.__codshipx_gsi_handler = null
    window.google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      callback: (response) => {
        if (typeof window.__codshipx_gsi_handler === 'function') {
          window.__codshipx_gsi_handler(response)
        }
      },
    })
    window.__codshipx_gsi_initialized = true
    window.__codshipx_gsi_client_id = clientId
  }
}

export async function openGooglePopup({ clientId, callback }) {
  await loadGoogleScript()
  ensureInitialized(clientId)
  window.__codshipx_gsi_handler = callback

  const container = document.createElement('div')
  container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;'
  document.body.appendChild(container)

  window.google.accounts.id.renderButton(container, { type: 'standard', size: 'large' })
  const clickTimer = setTimeout(() => {
    const btn = container.querySelector('div[role="button"]') || container.querySelector('button')
    if (btn) btn.click()
    else window.google.accounts.id.prompt()
  }, 100)

  setTimeout(() => {
    clearTimeout(clickTimer)
    container.remove()
  }, 5000)
}

export function normalizeLkMobile(raw) {
  const input = String(raw || '')
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('94')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1)
  return `0${digits.slice(0, 9)}`
}
