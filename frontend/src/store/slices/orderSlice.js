import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '@/utils/api'

export const fetchOrders = createAsyncThunk('orders/fetch', async (params = {}) => {
  const { status, ...rest } = params
  const queryParams = { ...rest }
  if (Array.isArray(status) && status.length > 0) {
    queryParams.status = status  // paramsSerializer in api.js handles array → status[]=...
  } else if (status) {
    queryParams.status = [status]
  }
  const res = await api.get('/seller/orders', { params: queryParams })
  return res.data
})

export const fetchOrderStats = createAsyncThunk('orders/stats', async () => {
  const res = await api.get('/seller/orders/stats')
  return res.data
})

export const createOrder = createAsyncThunk('orders/create', async (data, { rejectWithValue }) => {
  try {
    const config = data instanceof FormData ? { headers: { Accept: 'application/json' } } : {}
    const res = await api.post('/seller/orders', data, config)
    return res.data
  } catch (e) {
    return rejectWithValue(e.response?.data)
  }
})

const orderSlice = createSlice({
  name: 'orders',
  initialState: {
    list:       [], // Always initialize as empty array
    pagination: null,
    stats:      null,
    loading:    false,
    creating:   false,
    error:      null,
  },
  reducers: {},
  extraReducers: (b) => {
    b
      .addCase(fetchOrders.pending,     (s) => { s.loading = true })
      .addCase(fetchOrders.fulfilled,   (s, a) => {
        s.loading = false;
        s.list = Array.isArray(a.payload?.data) ? a.payload.data : [];
        s.pagination = a.payload;
      })
      .addCase(fetchOrders.rejected,    (s) => { s.loading = false })
      .addCase(fetchOrderStats.fulfilled, (s, a) => { s.stats = a.payload })
      .addCase(createOrder.pending,     (s) => { s.creating = true; s.error = null })
      .addCase(createOrder.fulfilled,   (s, a) => {
        s.creating = false;
        if (!Array.isArray(s.list)) s.list = [];
        if (a.payload?.order) s.list.unshift(a.payload.order);
      })
      .addCase(createOrder.rejected,    (s, a) => { s.creating = false; s.error = a.payload })
  },
})

export default orderSlice.reducer
