import { configureStore } from '@reduxjs/toolkit'
import authReducer   from './slices/authSlice'
import orderReducer  from './slices/orderSlice'
import creditReducer from './slices/creditSlice'

export const store = configureStore({
  reducer: {
    auth:   authReducer,
    orders: orderReducer,
    credit: creditReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,  // Disabled: state can include Dates/Blobs in dev
      immutableCheck:    { warnAfter: 300 },
    }),
})
