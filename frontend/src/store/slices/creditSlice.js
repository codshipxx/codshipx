import { createSlice } from '@reduxjs/toolkit'

const creditSlice = createSlice({
  name: 'credit',
  initialState: { balance: 0 },
  reducers: {
    setBalance(state, action) { state.balance = action.payload },
    deductCredit(state) { if (state.balance > 0) state.balance -= 1 },
  },
})

export const { setBalance, deductCredit } = creditSlice.actions
export default creditSlice.reducer
