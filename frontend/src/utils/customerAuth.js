export const CX_TOKEN_KEY = 'cx_token'

export function getCxToken() {
  return localStorage.getItem(CX_TOKEN_KEY) || ''
}

export function setCxToken(token) {
  if (!token) return
  localStorage.setItem(CX_TOKEN_KEY, token)
}

export function clearCxToken() {
  localStorage.removeItem(CX_TOKEN_KEY)
}
