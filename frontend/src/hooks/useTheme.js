import { useEffect, useState, useCallback } from 'react'

const KEY = 'codshipx_theme'
const EVENT = 'codshipx_theme_changed'

/**
 * Public-page theme hook — persists to localStorage.
 * For dashboard pages the preferred_theme comes from the user profile (DashboardLayout handles it).
 */
export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(KEY) || 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
    try {
      localStorage.setItem(KEY, theme)
    } catch { /* ignore */ }

    try {
      window.dispatchEvent(new CustomEvent(EVENT, { detail: theme }))
    } catch { /* ignore */ }
  }, [theme])

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        setTheme(localStorage.getItem(KEY) || 'light')
      } catch {
        setTheme('light')
      }
    }

    const onStorage = (e) => {
      if (e.key === KEY) {
        syncFromStorage()
      }
    }

    const onThemeEvent = (e) => {
      const next = e?.detail
      if (next === 'light' || next === 'dark') {
        setTheme(next)
      } else {
        syncFromStorage()
      }
    }

    window.addEventListener('storage', onStorage)
    window.addEventListener(EVENT, onThemeEvent)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(EVENT, onThemeEvent)
    }
  }, [])

  const toggle = useCallback(() => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  return { theme, toggle, isDark: theme !== 'light' }
}
