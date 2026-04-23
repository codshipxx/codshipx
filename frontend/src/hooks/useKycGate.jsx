import { useState } from 'react'
import { motion } from 'framer-motion'
import { ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'

export function useKycGate() {
  const { user } = useSelector((s) => s.auth)
  const [show, setShow] = useState(false)
  const isApproved = user?.seller_is_approved

  const gate = (fn) => (...args) => {
    if (!isApproved) { setShow(true); return }
    return fn(...args)
  }

  return { gate, showKycBlock: show, setShowKycBlock: setShow, isApproved }
}

export function KycBlockModal({ show, onClose }) {
  const navigate = useNavigate()
  if (!show) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.75)' }}>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="rounded-2xl p-6 max-w-sm w-full text-center"
        style={{ background: '#0f172a', border: '1px solid rgba(244,63,94,0.35)' }}
      >
        <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(244,63,94,0.12)' }}>
          <ShieldAlert size={28} className="text-rose-400" />
        </div>
        <h3 className="text-white font-bold text-lg mb-2">KYC Approval Required</h3>
        <p className="text-slate-400 text-sm mb-5">You need to complete KYC verification and get admin approval before you can use this feature.</p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-slate-400"
            style={{ background: 'rgba(255,255,255,0.06)' }}
          >Close</button>
          <button
            onClick={() => { onClose(); navigate('/seller/kyc') }}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white btn-gradient relative z-10"
          >Go to KYC</button>
        </div>
      </motion.div>
    </div>
  )
}
