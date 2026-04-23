import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '@/utils/api'

export const loginUser = createAsyncThunk('auth/login', async (data, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/login', data)
    localStorage.setItem('auth_token', res.data.token)
    localStorage.setItem('auth_user', JSON.stringify(res.data.user))
    return res.data
  } catch (e) {
    return rejectWithValue(e.response?.data?.message || 'Login failed')
  }
})

export const fetchMe = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/auth/me')
    if (!res.data || typeof res.data !== 'object' || !res.data.id) {
      return rejectWithValue('Invalid response')
    }
    return res.data
  } catch (e) {
    return rejectWithValue(e.response?.data?.message)
  }
})

function safeParseUser(val) {
  if (!val || val === 'undefined' || val === 'null' || val.startsWith('<')) return null
  try {
    const parsed = JSON.parse(val)
    if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.role) return null
    return parsed
  } catch { return null }
}

const storedUser = localStorage.getItem('auth_user')

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user:    safeParseUser(storedUser),
    token:   localStorage.getItem('auth_token') || null,
    loading: false,
    error:   null,
  },
  reducers: {
    logout(state) {
      state.user  = null
      state.token = null
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_user')
    },
    setUser(state, action) {
      if (!action.payload || typeof action.payload !== 'object') return
      state.user = action.payload
      localStorage.setItem('auth_user', JSON.stringify(action.payload))
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending,   (s) => { s.loading = true; s.error = null })
      .addCase(loginUser.fulfilled, (s, a) => { s.loading = false; s.user = a.payload.user; s.token = a.payload.token })
      .addCase(loginUser.rejected,  (s, a) => { s.loading = false; s.error = a.payload })
      .addCase(fetchMe.fulfilled,   (s, a) => {
        if (a.payload && typeof a.payload === 'object' && a.payload.id) {
          s.user = a.payload
          localStorage.setItem('auth_user', JSON.stringify(a.payload))
        }
      })
  },
})

export const { logout, setUser } = authSlice.actions
export default authSlice.reducer
