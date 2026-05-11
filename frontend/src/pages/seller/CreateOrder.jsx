import { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import {
  ArrowLeft, Plus, Trash2, CreditCard, AlertCircle, Search, User,
  CheckCircle2, ShieldAlert, RefreshCw, ClipboardCopy, MapPin, Info,
} from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { createOrder } from '@/store/slices/orderSlice'
import { setUser } from '@/store/slices/authSlice'
import api from '@/utils/api'
import { KycBlockModal } from '@/hooks/useKycGate'

const districts = [
  'Colombo','Gampaha','Kalutara','Kandy','Matale','Nuwara Eliya',
  'Galle','Matara','Hambantota','Jaffna','Kilinochchi','Mannar',
  'Mullaitivu','Vavuniya','Puttalam','Kurunegala','Anuradhapura',
  'Polonnaruwa','Badulla','Monaragala','Ratnapura','Kegalle',
  'Trincomalee','Batticaloa','Ampara',
]

const LEAD_SOURCES = ['Facebook','Instagram','WhatsApp','TikTok','Google','Walk-in','Referral','Other']

const generateOrderNumber = (usedNumbers) => {
  for (let i = 0; i < 300; i += 1) {
    const candidate = String(Math.floor(Math.random() * 100000)).padStart(5, '0')
    if (!usedNumbers.has(candidate)) {
      usedNumbers.add(candidate)
      return candidate
    }
  }
  const fallback = String(Date.now() % 100000).padStart(5, '0')
  usedNumbers.add(fallback)
  return fallback
}

const blankItem = {
  product_id: '',
  item_code: '',
  description: '',
  available_qty: '',
  quantity: '1',
  selling_price: '',
}

const emptyOrderFormValues = {
  customer_phone: '',
  customer_phone_2: '',
  customer_name: '',
  customer_address: '',
  customer_city: '',
  customer_district: '',
  deliver_id: '',
  weight: '',
  delivery_charge: '',
  actual_delivery_charge: '',
  return_charges: '',
  payment_type: 'cod',
  cod_amount: '',
  old_waybill_id: '',
  lead_source: '',
  remarks: '',
  discount_cod_remark: '',
  payment_slip: null,
}


const inputBase = 'w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white text-gray-800 transition-all'
const disabledInput = 'w-full border-2 border-dashed border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 text-gray-400 cursor-not-allowed select-none'

function Field({ label, children, error, required = false }) {
  return (
    <div>
      <label className="block text-xs text-gray-500 mb-1">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  )
}

function CreateOrder() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { creating } = useSelector((s) => s.orders)
  const { user } = useSelector((s) => s.auth)
  const isApproved = user?.seller_is_approved
  const [kycBlock, setKycBlock] = useState(false)
  const creditBalance = user?.credit?.balance ?? 0
  const lowCreditThreshold = user?.low_credit_threshold ?? 10

  const [products, setProducts] = useState([])
  const [couriers, setCouriers] = useState([])
  const [waybillRanges, setWaybillRanges] = useState([])
  const [committedItems, setCommittedItems] = useState([])
  const [currentItem, setCurrentItem] = useState(blankItem)
  const [appliedTotals, setAppliedTotals] = useState({ itemsTotal: 0, deliveryCharge: 0, grandTotal: 0 })
  const [totalsApplied, setTotalsApplied] = useState(false)
  const [lowStockThreshold, setLowStockThreshold] = useState(10)
  const [cxInfo, setCxInfo] = useState(null)
  const [cxLoading, setCxLoading] = useState(false)
  const [cxViewAllLoading, setCxViewAllLoading] = useState(false)
  const [itemError, setItemError] = useState('')
  const [citySuggestions, setCitySuggestions] = useState([])
  const [showCitySuggestions, setShowCitySuggestions] = useState(false)
  const [formResetKey, setFormResetKey] = useState(0)
  const cityTimerRef = useRef(null)
  const cxTimerRef = useRef(null)
  const paymentSlipRef = useRef(null)
  const usedOrderNumbersRef = useRef(new Set())
  const [generatedOrderNumber, setGeneratedOrderNumber] = useState(() => generateOrderNumber(usedOrderNumbersRef.current))

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: emptyOrderFormValues,
  })

  const watchPhone = watch('customer_phone')
  const watchDelivery = Number(watch('delivery_charge') || 0)
  const watchPaymentType = watch('payment_type')
  const watchCodAmount = watch('cod_amount')
  const watchPaymentSlip = watch('payment_slip')
  const isDiscounted = watchPaymentType === 'discounted_cod'

  const refreshOrderCreateData = async () => {
    const [productRes, courierRes, rangeRes] = await Promise.all([
      api.get('/seller/products').catch(() => ({ data: { data: [] } })),
      api.get('/seller/waybill-ranges/couriers').catch(() => ({ data: [] })),
      api.get('/seller/waybill-ranges').catch(() => ({ data: [] })),
    ])

    const productList = productRes.data.data || productRes.data || []
    const courierList = courierRes.data || []
    const rangeList = rangeRes.data || []

    setProducts(productList)
    setLowStockThreshold(Number(productRes.data.low_stock_threshold || 10))
    setCouriers(courierList)
    setWaybillRanges(rangeList)

    const sellerCourier = user?.courierAccount?.courier_name
    if (sellerCourier && courierList.includes(sellerCourier)) {
      setValue('deliver_id', sellerCourier)
    }
  }

  useEffect(() => {
    refreshOrderCreateData()
  }, [])

  const fetchCxInfo = async (digits, { viewAll = false } = {}) => {
    const params = {
      mobile: '0' + digits.slice(-9),
      page: 1,
      per_page: viewAll ? 100 : 5,
      view_all: viewAll,
    }

    if (viewAll) setCxViewAllLoading(true)
    else setCxLoading(true)

    try {
      const r = await api.get('/seller/cx/lookup', { params })
      setCxInfo(r.data)
    } catch {
      setCxInfo(null)
    } finally {
      if (viewAll) setCxViewAllLoading(false)
      else setCxLoading(false)
    }
  }

  useEffect(() => {
    if (cxTimerRef.current) clearTimeout(cxTimerRef.current)
    const digits = (watchPhone || '').replace(/\D/g, '')
    if (digits.length < 9) {
      setCxInfo(null)
      return
    }

    cxTimerRef.current = setTimeout(() => {
      fetchCxInfo(digits, { viewAll: false })
    }, 500)

    return () => clearTimeout(cxTimerRef.current)
  }, [watchPhone])

  const itemsTotal = useMemo(
    () => committedItems.reduce((sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.selling_price) || 0)), 0),
    [committedItems],
  )
  const committedQtyByProduct = useMemo(() => committedItems.reduce((acc, item) => {
    const productId = Number(item.product_id || 0)
    if (!productId) return acc
    const qty = Number(item.quantity || 0)
    acc[productId] = (acc[productId] || 0) + qty
    return acc
  }, {}), [committedItems])

  const getAvailableQtyForProduct = (productId) => {
    const normalizedId = Number(productId || 0)
    if (!normalizedId) return 0
    const product = products.find((entry) => entry.id === normalizedId)
    if (!product) return 0
    const committed = Number(committedQtyByProduct[normalizedId] || 0)
    return Math.max(0, Number(product.quantity || 0) - committed)
  }

  const liveGrandTotal = itemsTotal + watchDelivery
  const displayedItemsTotal = totalsApplied ? appliedTotals.itemsTotal : 0
  const displayedDeliveryCharge = totalsApplied ? appliedTotals.deliveryCharge : 0
  const displayedGrandTotal = totalsApplied ? appliedTotals.grandTotal : 0

  useEffect(() => {
    setTotalsApplied(false)

    if (watchPaymentType === 'cod') {
      setValue('cod_amount', '')
    }

    if (watchPaymentType !== 'discounted_cod') {
      setValue('discount_cod_remark', '')
      setValue('payment_slip', null)
      if (paymentSlipRef.current) paymentSlipRef.current.value = ''
    }

    if (watchPaymentType === 'prepaid' || watchPaymentType === 'free') {
      setValue('cod_amount', '0')
    }
  }, [itemsTotal, watchDelivery, watchPaymentType, setValue])

  const handleCityInput = (val) => {
    setValue('customer_city', val, { shouldDirty: true, shouldTouch: true, shouldValidate: true })
    if (cityTimerRef.current) clearTimeout(cityTimerRef.current)
    if (!val || val.length < 2) { setCitySuggestions([]); setShowCitySuggestions(false); return }
    cityTimerRef.current = setTimeout(async () => {
      try {
        const r = await api.get('/public/cities', { params: { q: val } })
        const rows = Array.isArray(r.data) ? r.data : []
        setCitySuggestions(rows)
        setShowCitySuggestions(rows.length > 0)

        const normalized = val.trim().toLowerCase()
        const exact = rows.find((item) => String(item.city || '').trim().toLowerCase() === normalized)
        if (exact?.district) {
          setValue('customer_district', exact.district, { shouldDirty: true, shouldTouch: true, shouldValidate: true })
        }
      } catch { setCitySuggestions([]) }
    }, 200)
  }

  const selectCity = (item) => {
    setValue('customer_city', item.city, { shouldDirty: true, shouldTouch: true, shouldValidate: true })
    setValue('customer_district', item.district, { shouldDirty: true, shouldTouch: true, shouldValidate: true })
    setCitySuggestions([])
    setShowCitySuggestions(false)
  }

  const cxStatus = cxInfo?.is_blacklisted ? 'blacklisted'
    : cxInfo?.is_my_cx ? 'my_cx'
    : cxInfo?.found ? 'other_cx'
    : null

  const cxColors = {
    blacklisted: { border: 'rgba(244,63,94,0.45)', header: 'rgba(244,63,94,0.10)', hBorder: 'rgba(244,63,94,0.25)', text: '#fb7185' },
    my_cx: { border: 'rgba(152,204,64,0.35)', header: 'rgba(152,204,64,0.08)', hBorder: 'rgba(152,204,64,0.20)', text: '#98CC40' },
    other_cx: { border: 'rgba(251,191,36,0.35)', header: 'rgba(251,191,36,0.08)', hBorder: 'rgba(251,191,36,0.20)', text: '#fbbf24' },
    default: { border: 'rgba(139,92,246,0.18)', header: 'transparent', hBorder: 'rgba(139,92,246,0.15)', text: '#a0a8d0' },
  }
  const cxColor = cxColors[cxStatus || 'default']
  const cxScore = Number(cxInfo?.cx_score ?? cxInfo?.success_rate ?? 0)
  const cxScoreCfg = cxScore >= 90
    ? { label: 'Excellent', color: '#16a34a', bg: 'rgba(22,163,74,0.12)' }
    : cxScore >= 70
      ? { label: 'Good', color: '#2563eb', bg: 'rgba(37,99,235,0.12)' }
      : cxScore >= 50
        ? { label: 'Risky', color: '#d97706', bg: 'rgba(217,119,6,0.12)' }
        : { label: 'Dangerous', color: '#dc2626', bg: 'rgba(220,38,38,0.12)' }

  // State for CX profile detail visibility
  const [showCxDetails, setShowCxDetails] = useState(false)

  const handleViewAllHistory = () => {
    const digits = (watchPhone || '').replace(/\D/g, '')
    if (digits.length < 9) return
    fetchCxInfo(digits, { viewAll: true })
  }

  const fillFromCx = () => {
    if (!cxInfo) return
    if (cxInfo.name) setValue('customer_name', cxInfo.name)
    if (cxInfo.address) setValue('customer_address', cxInfo.address)
    if (cxInfo.city) setValue('customer_city', cxInfo.city)
    if (cxInfo.district) setValue('customer_district', cxInfo.district)
    if (cxInfo.phone_2) setValue('customer_phone_2', cxInfo.phone_2.replace(/^0/, ''))
    if (cxInfo.lead_source) setValue('lead_source', cxInfo.lead_source)
    if (cxInfo.remarks) setValue('remarks', cxInfo.remarks)
    toast.success('Customer details filled')
  }

  const setCurrentItemField = (field, value) => {
    setCurrentItem((prev) => ({ ...prev, [field]: value }))
  }

  useEffect(() => {
    if (!currentItem.product_id) return
    const availableQty = getAvailableQtyForProduct(currentItem.product_id)
    setCurrentItem((prev) => {
      const nextAvailable = String(availableQty)
      if (prev.available_qty === nextAvailable) return prev
      return { ...prev, available_qty: nextAvailable }
    })
  }, [currentItem.product_id, committedQtyByProduct, products])

  const hydrateCurrentItemFromProduct = (productId) => {
    const product = products.find((entry) => entry.id === Number(productId))
    if (!product) return

    setCurrentItem((prev) => ({
      ...prev,
      product_id: String(product.id),
      item_code: product.item_code || '',
      description: product.name || '',
      selling_price: String(product.selling_price ?? ''),
      available_qty: String(getAvailableQtyForProduct(product.id)),
      quantity: prev.quantity || '1',
    }))

    const availableQty = getAvailableQtyForProduct(product.id)

    if (availableQty <= 0) {
      toast.error(`No stock available for ${product.name}`)
      return
    }

    if (availableQty <= lowStockThreshold) {
      toast(`Low stock: ${product.name} has only ${availableQty} item(s) left`, { icon: '⚠️' })
    }
  }

  const addCommittedItem = () => {
    if (!currentItem.product_id) {
      setItemError('Select a product before adding item')
      return
    }

    if (!currentItem.description.trim()) {
      setItemError('Description is required before adding the row')
      return
    }

    if (!Number(currentItem.quantity) || Number(currentItem.quantity) < 1) {
      setItemError('Quantity must be at least 1')
      return
    }

    if (Number(currentItem.selling_price) < 0 || currentItem.selling_price === '') {
      setItemError('Selling price is required')
      return
    }

    if (currentItem.product_id) {
      const available = getAvailableQtyForProduct(currentItem.product_id)
      const requested = Number(currentItem.quantity || 0)

      if (available <= 0) {
        setItemError('No stock available for required quantity.')
        return
      }

      if (requested > available) {
        setItemError('No stock available for required quantity.')
        return
      }
    }

    setCommittedItems((prev) => ([
      ...prev,
      {
        ...currentItem,
        quantity: String(Number(currentItem.quantity)),
        selling_price: String(Number(currentItem.selling_price)),
      },
    ]))
    setCurrentItem(blankItem)
    setItemError('')
  }

  const removeCommittedItem = (index) => {
    setCommittedItems((prev) => prev.filter((_, itemIndex) => itemIndex !== index))
  }

  const applyTotals = () => {
    const nextTotals = {
      itemsTotal,
      deliveryCharge: watchDelivery,
      grandTotal: liveGrandTotal,
    }

    setAppliedTotals(nextTotals)
    setTotalsApplied(true)

    if (watchPaymentType === 'cod') {
      setValue('cod_amount', nextTotals.grandTotal.toFixed(2))
      return
    }

    if (watchPaymentType === 'discounted_cod') {
      if (watchCodAmount === '' || watchCodAmount === null || watchCodAmount === undefined) {
        setValue('cod_amount', nextTotals.grandTotal.toFixed(2))
      }
      return
    }

    setValue('cod_amount', '0')
  }

  const populateCurrentItem = (product) => {
    setCurrentItem({
      product_id: String(product.id),
      item_code: product.item_code || '',
      description: product.name || '',
      available_qty: String(getAvailableQtyForProduct(product.id)),
      quantity: '1',
      selling_price: String(product.selling_price ?? ''),
    })
  }

  const submitOrder = async (formData, isDraft = false) => {
    if (!isApproved) { setKycBlock(true); return }
    if (!formData.customer_city || !formData.customer_city.trim()) {
      toast.error('City is required')
      return
    }
    if (!formData.deliver_id) {
      toast.error('Deliver is required')
      return
    }
    if (!isDraft && creditBalance < 1) {
      toast.error('Insufficient credits')
      return
    }

    if (committedItems.length === 0) {
      toast.error('Add at least one order item')
      return
    }

    if (!totalsApplied) {
      toast.error('Press Total + before saving the order')
      return
    }

    const resolvedCodAmount = (() => {
      if (formData.payment_type === 'cod') {
        return liveGrandTotal
      }

      if (formData.payment_type === 'discounted_cod') {
        return Number(formData.cod_amount || 0)
      }

      return 0
    })()

    const { payment_slip, ...formValues } = formData
    // Prepend 0 to phone numbers (form strips leading 0)
    if (formValues.customer_phone && !formValues.customer_phone.startsWith('0') && !formValues.customer_phone.startsWith('+')) {
      formValues.customer_phone = '0' + formValues.customer_phone
    }
    if (formValues.customer_phone_2 && formValues.customer_phone_2.length > 0 && !formValues.customer_phone_2.startsWith('0') && !formValues.customer_phone_2.startsWith('+')) {
      formValues.customer_phone_2 = '0' + formValues.customer_phone_2
    }
    const payload = {
      ...formValues,
      deliver_name: formValues.deliver_id,
      cod_amount: resolvedCodAmount,
      delivery_charge: appliedTotals.deliveryCharge,
      items: committedItems.map((item) => ({
        product_id: item.product_id || null,
        item_code: item.item_code || '',
        description: item.description,
        quantity: Number(item.quantity),
        selling_price: Number(item.selling_price),
      })),
      product_name: committedItems[0]?.description || 'Order Items',
      product_description: committedItems.map((item) => item.description).join(', '),
      quantity: committedItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      is_draft: isDraft,
    }

    let result
    const selectedFile = watchPaymentSlip?.[0]
    if (selectedFile) {
      const formDataPayload = new FormData()
      Object.entries(payload).forEach(([key, value]) => {
        if (Array.isArray(value) || typeof value === 'object') {
          formDataPayload.append(key, JSON.stringify(value))
        } else if (value !== undefined && value !== null) {
          formDataPayload.append(key, String(value))
        }
      })
      formDataPayload.append('payment_slip', selectedFile)
      result = await dispatch(createOrder(formDataPayload))
    } else {
      result = await dispatch(createOrder(payload))
    }
    if (createOrder.fulfilled.match(result)) {
      if (result.payload?.sync_status === 'failed') {
        toast.error(result.payload?.sync_message || 'Order saved, but FDE sync failed')
      } else if (result.payload?.sync_status === 'success') {
        toast.success(isDraft ? 'Draft saved and synced to FDE' : 'Order created and synced to FDE')
      } else {
        toast.success(isDraft ? 'Draft saved' : 'Order created')
      }

      // Reset immediately so seller can start the next order without delay.
      await refreshOrderCreateData()
      resetForNewOrder()

      try {
        const response = await api.get('/auth/me')
        dispatch(setUser(response.data))
      } catch {}
      return
    }

    const msg = result.payload?.message || result.payload?.errors
    toast.error(typeof msg === 'object' ? Object.values(msg).flat()[0] : msg || 'Failed')
  }

  const resetForNewOrder = () => {
    const defaultDeliver = user?.courierAccount?.courier_name || ''
    reset({ ...emptyOrderFormValues, deliver_id: defaultDeliver })
    setGeneratedOrderNumber(generateOrderNumber(usedOrderNumbersRef.current))
    setCommittedItems([])
    setCurrentItem(blankItem)
    setAppliedTotals({ itemsTotal: 0, deliveryCharge: 0, grandTotal: 0 })
    setTotalsApplied(false)
    setItemError('')
    setCitySuggestions([])
    setShowCitySuggestions(false)
    setCxInfo(null)
    if (paymentSlipRef.current) paymentSlipRef.current.value = ''
    setFormResetKey((k) => k + 1)
  }

  return (
    <DashboardLayout>
      <KycBlockModal show={kycBlock} onClose={() => setKycBlock(false)} />
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="p-1.5 rounded text-gray-500 hover:bg-gray-100">
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-lg font-bold text-gray-800">Create New Order</h1>
        </div>
        <button
          type="button"
          onClick={resetForNewOrder}
          className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + New Order
        </button>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border self-start"
          style={{ borderColor: creditBalance < lowCreditThreshold ? 'rgba(244,63,94,0.40)' : 'rgba(16,185,129,0.35)', background: creditBalance < lowCreditThreshold ? 'rgba(244,63,94,0.12)' : 'rgba(16,185,129,0.12)' }}>
          <CreditCard size={15} style={{ color: creditBalance < lowCreditThreshold ? '#f43f5e' : '#10b981' }} />
          <span className="text-sm font-bold" style={{ color: '#e8e4ff' }}>{creditBalance}</span>
          <span className="text-xs" style={{ color: '#a0a8d0' }}>credits</span>
        </div>
      </div>

      {creditBalance < lowCreditThreshold && (
        <div className="mb-4 p-3 rounded-lg flex items-center gap-2 bg-amber-50 border border-amber-200">
          <AlertCircle size={16} className="text-amber-500" />
          <p className="text-amber-800 text-sm">
            Low credit balance. <button type="button" onClick={() => navigate('/seller/credits')} className="underline font-semibold">Buy credits</button>
          </p>
        </div>
      )}

      <form key={formResetKey} autoComplete="off" onSubmit={handleSubmit((data) => submitOrder(data, false))}>
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-4">
          <div className="space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold mb-4 text-sm text-gray-700">Enter Customer Details and Order Details</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                <Field label="Phone 1" required error={errors.customer_phone?.message}>
                  <div className="flex">
                    <span className="px-2 py-2 bg-gray-100 border border-gray-300 border-r-0 rounded-l text-gray-600 text-sm">0</span>
                    <input
                      {...register('customer_phone', {
                        required: 'Phone 1 is required',
                        pattern: { value: /^[0-9]{9}$/, message: 'Enter 9 digits after 0' },
                      })}
                      className="flex-1 border border-gray-300 rounded-r px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                      placeholder="771234567"
                      autoComplete="new-password"
                    />
                  </div>
                </Field>

                <Field label="Phone 2" error={errors.customer_phone_2?.message}>
                  <div className="flex">
                    <span className="px-2 py-2 bg-gray-100 border border-gray-300 border-r-0 rounded-l text-gray-600 text-sm">0</span>
                    <input
                      {...register('customer_phone_2', {
                        pattern: { value: /^([0-9]{9})?$/, message: 'Enter 9 digits after 0' },
                      })}
                      className="flex-1 border border-gray-300 rounded-r px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                      placeholder="112345678"
                      autoComplete="new-password"
                    />
                  </div>
                </Field>

                <Field label="Customer Name" required error={errors.customer_name?.message}>
                  <input {...register('customer_name', { required: 'Customer name is required' })} className={inputBase} />
                </Field>

                <Field label="Order Address" required error={errors.customer_address?.message}>
                  <input {...register('customer_address', { required: 'Address is required' })} className={inputBase} />
                </Field>

                <Field label="Deliver" required error={errors.deliver_id?.message}>
                  <select {...register('deliver_id', { required: 'Deliver is required' })} className={inputBase}>
                    <option value="">Select Deliver</option>
                    {couriers.map((courier) => <option key={courier} value={courier}>{courier}</option>)}
                  </select>
                </Field>

                <Field label="City" required error={errors.customer_city?.message}>
                  <div className="relative">
                    <input
                      {...register('customer_city', { required: 'City is required' })}
                      value={watch('customer_city')}
                      onChange={(e) => handleCityInput(e.target.value)}
                      onBlur={() => setTimeout(() => setShowCitySuggestions(false), 150)}
                      className={inputBase}
                      placeholder="e.g. Colombo"
                      autoComplete="off"
                    />
                    {showCitySuggestions && citySuggestions.length > 0 && (
                      <ul className="absolute z-50 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto mt-1">
                        {citySuggestions.map((item, i) => (
                          <li
                            key={i}
                            onMouseDown={() => selectCity(item)}
                            className="px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 flex justify-between items-center"
                          >
                            <span className="text-gray-800">{item.city}</span>
                            <span className="text-xs text-gray-400">{item.district}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Field>

                <Field label="District" required error={errors.customer_district?.message}>
                  <select {...register('customer_district', { required: 'District required' })} className={inputBase}>
                    <option value="">Select District</option>
                    {districts.map((district) => <option key={district} value={district}>{district}</option>)}
                  </select>
                </Field>
              </div>

              <div className="border-t border-orange-300 mt-4 pt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
                <Field label="Waybill ID">
                  <input value="" disabled className={disabledInput} placeholder="Auto-assigned by courier" />
                </Field>
                <div className="xl:col-span-2">
                  <Field label="Order Number">
                    <input value="Auto-assigned on save" disabled className={disabledInput + ' font-mono text-sm'} title="Assigned automatically by the system" />
                  </Field>
                </div>
                <Field label="Weight (Kg)" required error={errors.weight?.message}>
                  <input
                    {...register('weight', {
                      required: 'Weight is required',
                      validate: (value) => Number(value) > 0 || 'Weight must be greater than 0',
                    })}
                    type="number"
                    min="0"
                    step="0.1"
                    className={inputBase}
                    placeholder="0.5"
                  />
                </Field>
                <Field label="Delivery Charge" required error={errors.delivery_charge?.message}>
                  <input {...register('delivery_charge', { required: 'Delivery charge is required' })} type="number" min="0" className={inputBase} placeholder="450" />
                </Field>
                <Field label="Actual Delivery Charge">
                  <input value="" disabled className={disabledInput} placeholder="Set after dispatch" />
                </Field>
                <Field label="Return Charges">
                  <input {...register('return_charges')} type="number" min="0" className={inputBase} placeholder="200" />
                </Field>

                <Field label="Payment Type">
                  <select {...register('payment_type')} className={inputBase}>
                    <option value="cod">COD</option>
                    <option value="discounted_cod">DISCOUNT COD</option>
                    <option value="prepaid">Prepaid</option>
                    <option value="free">Free</option>
                  </select>
                </Field>

                <Field label="COD Amount">
                  <input
                    {...register('cod_amount', {
                      validate: (value) => {
                        if (watchPaymentType !== 'discounted_cod') return true
                        if (value === '' || value === null || value === undefined) return 'COD amount is required for discounted COD'
                        if (Number(value) < 0) return 'COD amount cannot be negative'
                        return true
                      },
                    })}
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={watchPaymentType !== 'discounted_cod'}
                    className={watchPaymentType === 'discounted_cod' ? inputBase : disabledInput}
                    placeholder={watchPaymentType === 'discounted_cod' ? 'Enter COD amount' : ''}
                  />
                </Field>

                <Field label="Old Waybill ID">
                  <select {...register('old_waybill_id')} className={inputBase}>
                    <option value="">Select old waybill</option>
                    {waybillRanges.map((range) => (
                      <option key={range.id} value={range.waybill_start}>
                        {range.deliver_company} - {range.waybill_start}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Lead Source">
                  <select {...register('lead_source')} className={inputBase}>
                    <option value="">Select Lead Source</option>
                    {LEAD_SOURCES.map((source) => <option key={source} value={source}>{source}</option>)}
                  </select>
                </Field>

                <Field label="Remarks">
                  <input {...register('remarks')} className={inputBase} />
                </Field>
              </div>

              {isDiscounted && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-amber-800">Discounted COD lets you edit the COD Amount manually after pressing Total +.</p>
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Attach Payment Slip (optional)</label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      ref={paymentSlipRef}
                      onChange={(e) => {
                        setValue('payment_slip', e.target.files)
                      }}
                      className="block w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Remark (optional)</label>
                    <input {...register('discount_cod_remark')} className={inputBase} placeholder="Remark for discounted COD" />
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold mb-4 text-sm text-gray-700">Enter Order Items</h3>

              <div className="grid grid-cols-12 gap-2 text-[10px] font-semibold text-gray-500 uppercase mb-2">
                <div className="col-span-12 md:col-span-2">Item Code</div>
                <div className="col-span-12 md:col-span-4">Description / Warranty</div>
                <div className="col-span-4 md:col-span-1 text-center">Ava. Qty</div>
                <div className="col-span-4 md:col-span-1 text-center">Quantity</div>
                <div className="col-span-4 md:col-span-2 text-right">Selling Price</div>
                <div className="hidden md:block md:col-span-2 text-right">Total</div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-start mb-3">
                <div className="col-span-12 md:col-span-2">
                  <select
                    value={currentItem.product_id}
                    onChange={(e) => hydrateCurrentItemFromProduct(e.target.value)}
                    className={inputBase}
                  >
                    <option value="">Select a Product</option>
                    {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                  </select>
                </div>
                <div className="col-span-12 md:col-span-4">
                  <input value={currentItem.description} onChange={(e) => setCurrentItemField('description', e.target.value)} className={inputBase} placeholder="Description / Warranty" />
                </div>
                <div className="col-span-4 md:col-span-1">
                  <input value={currentItem.available_qty} disabled className={disabledInput} />
                </div>
                <div className="col-span-4 md:col-span-1">
                  <input value={currentItem.quantity} onChange={(e) => setCurrentItemField('quantity', e.target.value)} type="number" min="1" className={`${inputBase} no-number-spin`} />
                </div>
                <div className="col-span-4 md:col-span-2">
                  <input value={currentItem.selling_price} disabled type="number" min="0" className={disabledInput} />
                </div>
                <div className="col-span-10 md:col-span-1 flex items-center justify-end py-2 text-sm font-semibold text-gray-700">
                  {(Number(currentItem.quantity || 0) * Number(currentItem.selling_price || 0)).toFixed(2)}
                </div>
                <div className="col-span-2 md:col-span-1 flex items-center justify-end">
                  {(!currentItem.product_id || Number(currentItem.available_qty || 0) > 0) ? (
                    <button type="button" onClick={addCommittedItem} className="w-10 h-10 rounded bg-blue-600 text-white flex items-center justify-center">
                      <Plus size={18} />
                    </button>
                  ) : (
                    <div className="w-10 h-10 rounded bg-red-100 text-red-500 flex items-center justify-center text-xs font-bold" title="No stock">
                      !
                    </div>
                  )}
                </div>
              </div>

              {!!currentItem.product_id && Number(currentItem.available_qty || 0) <= lowStockThreshold && (
                <p className="text-amber-600 text-xs mb-2">
                  {Number(currentItem.available_qty || 0) <= 0
                    ? 'No stock available for this product. Please restock before adding it to an order.'
                    : `Low stock warning: only ${currentItem.available_qty} item(s) left for this product.`}
                </p>
              )}

              {itemError && <p className="text-red-500 text-xs mb-3">{itemError}</p>}

              <div className="space-y-2">
                {committedItems.map((item, index) => {
                  const lineTotal = Number(item.quantity || 0) * Number(item.selling_price || 0)
                  return (
                    <div key={`${item.item_code}-${index}`} className="grid grid-cols-12 gap-2 items-center rounded-lg border border-gray-200 p-2">
                      <div className="col-span-12 md:col-span-2 text-sm text-gray-700">{item.item_code || '-'}</div>
                      <div className="col-span-12 md:col-span-4 text-sm text-gray-800">{item.description}</div>
                      <div className="col-span-4 md:col-span-1 text-center text-sm text-gray-600">{item.available_qty || '-'}</div>
                      <div className="col-span-4 md:col-span-1 text-center text-sm text-gray-800">{item.quantity}</div>
                      <div className="col-span-4 md:col-span-2 text-right text-sm text-gray-800">{Number(item.selling_price).toFixed(2)}</div>
                      <div className="col-span-8 md:col-span-1 text-right font-semibold text-gray-900">{lineTotal.toFixed(2)}</div>
                      <div className="col-span-4 md:col-span-1 flex justify-end">
                        <button type="button" onClick={() => removeCommittedItem(index)} className="text-red-500 hover:text-red-700 p-1">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex justify-end text-sm py-1 gap-6">
                  <span className="text-gray-500 w-32 text-right">Total Amount</span>
                  <span className="font-semibold text-gray-800 w-24 text-right">{displayedItemsTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-end text-sm py-1 gap-6">
                  <span className="text-gray-500 w-32 text-right">Delivery Charge</span>
                  <span className="font-semibold text-gray-800 w-24 text-right">{displayedDeliveryCharge.toFixed(2)}</span>
                </div>
                <div className="flex justify-end text-base font-bold py-2 gap-6 border-t border-gray-800 mt-2">
                  <span className="text-gray-700 w-32 text-right">Grand Total</span>
                  <span className="text-gray-900 w-24 text-right">{displayedGrandTotal.toFixed(2)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-amber-700">{totalsApplied ? 'Totals are updated.' : 'Press Total + to refresh COD amount and grand total.'}</p>
                  <button type="button" onClick={applyTotals} className="px-4 py-2 rounded text-sm font-semibold text-white bg-blue-600">
                    Total +
                  </button>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                <div className="flex-1 max-w-xl">
                  <label className="block text-xs text-gray-500 mb-1">Description</label>
                  <input value="" disabled className={disabledInput} />
                </div>
                <div className="flex gap-2 self-end">
                  <button type="button" onClick={handleSubmit((data) => submitOrder(data, true))} className="px-4 py-2 rounded text-sm font-semibold border border-violet-300 text-violet-700 bg-violet-50">
                    Save Draft
                  </button>
                  <button type="submit" disabled={creating || creditBalance < 1} className="px-6 py-2 rounded text-sm font-semibold text-white bg-emerald-500 disabled:opacity-50">
                    {creating ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border overflow-hidden" style={{ background: 'var(--color-card)', borderColor: cxColor.border }}>
              <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ borderColor: cxColor.hBorder, background: cxColor.header }}>
                {cxLoading ? (
                  <RefreshCw size={14} className="animate-spin" style={{ color: '#a0a8d0' }} />
                ) : cxStatus === 'blacklisted' ? (
                  <ShieldAlert size={14} style={{ color: '#fb7185' }} />
                ) : cxStatus === 'my_cx' ? (
                  <CheckCircle2 size={14} style={{ color: '#98CC40' }} />
                ) : cxStatus === 'other_cx' ? (
                  <Info size={14} style={{ color: '#fbbf24' }} />
                ) : (
                  <Search size={14} style={{ color: '#a0a8d0' }} />
                )}
                <span className="text-xs font-semibold" style={{ color: cxColor.text }}>
                  {cxLoading ? 'Looking up...' : cxStatus === 'blacklisted' ? 'Blacklisted Customer' : cxStatus === 'my_cx' ? 'Your Customer' : cxStatus === 'other_cx' ? 'Existing Platform Customer' : 'Customer Lookup'}
                </span>
              </div>

              <div className="p-4">
                {!cxInfo && !cxLoading && <p className="text-xs text-center py-3" style={{ color: '#6870a0' }}>Enter phone number to look up customer history</p>}

                {cxInfo && !cxLoading && (
                  <div className="space-y-3">
                    {cxInfo.is_blacklisted && (
                      <div className="rounded-lg px-3 py-2.5 flex items-start gap-2" style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)' }}>
                        <ShieldAlert size={14} className="flex-shrink-0 mt-0.5" style={{ color: '#fb7185' }} />
                        <div>
                          <p className="text-xs font-bold" style={{ color: '#fb7185' }}>High return risk</p>
                          <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: '#fda4af' }}>{cxInfo.blacklist_reason || `${cxInfo.returned_orders} returns out of ${cxInfo.total_orders} orders`}</p>
                        </div>
                      </div>
                    )}

                    {(cxInfo.found || cxInfo.is_my_cx) && (
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          ['Total', cxInfo.total_orders ?? 0, '#e8e4ff'],
                          ['Delivered', cxInfo.delivered_orders ?? 0, '#98CC40'],
                          ['Returned', cxInfo.returned_orders ?? 0, cxInfo.is_blacklisted ? '#fb7185' : '#fbbf24'],
                        ].map(([label, value, color]) => (
                          <div key={label} className="text-center p-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
                            <p className="text-sm font-bold" style={{ color }}>{value}</p>
                            <p className="text-[10px] mt-0.5" style={{ color: '#6870a0' }}>{label}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {(cxInfo.total_orders ?? 0) > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px]" style={{ color: '#a0a8d0' }}>Return Rate</span>
                          <span className="text-[10px] font-bold" style={{ color: cxInfo.is_blacklisted ? '#fb7185' : '#fbbf24' }}>{cxInfo.return_rate ?? 0}%</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.07)' }}>
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, cxInfo.return_rate ?? 0)}%`, background: cxInfo.is_blacklisted ? '#fb7185' : '#fbbf24' }} />
                        </div>
                      </div>
                    )}

                    {(cxInfo.total_orders ?? 0) > 0 && (
                      <div className="rounded-lg p-2.5" style={{ background: cxScoreCfg.bg, border: `1px solid ${cxScoreCfg.color}55` }}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold" style={{ color: cxScoreCfg.color }}>CX Score</span>
                          <span className="text-[11px] font-bold" style={{ color: cxScoreCfg.color }}>{cxScore.toFixed(1)}% · {cxScoreCfg.label}</span>
                        </div>
                        <p className="text-[10px] mt-1" style={{ color: '#a0a8d0' }}>
                          Success Rate = (Delivered / Total Orders) × 100
                        </p>
                      </div>
                    )}

                    {/* CX Credit Limit Recommendation */}
                    {cxInfo.found && cxInfo.recommended_cod_limit && (
                      <div className="rounded-lg p-2.5" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)' }}>
                        <p className="text-[10px] font-bold mb-1" style={{ color: '#34d399' }}>💡 Recommended COD Limit</p>
                        <p className="text-base font-bold" style={{ color: '#34d399' }}>LKR {Number(cxInfo.recommended_cod_limit).toLocaleString()}</p>
                        <p className="text-[10px] mt-0.5" style={{ color: '#6ee7b7' }}>{cxInfo.credit_limit_reason}</p>
                        <p className="text-[10px] mt-1" style={{ color: '#a0a8d0' }}>Suggestion only — you can set any amount.</p>
                      </div>
                    )}
                    {cxInfo.found && !cxInfo.recommended_cod_limit && cxInfo.credit_limit_reason && (
                      <div className="rounded-lg p-2" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
                        <p className="text-[10px]" style={{ color: '#fbbf24' }}>⚠ {cxInfo.credit_limit_reason}</p>
                      </div>
                    )}

                    {(cxInfo.is_my_cx || cxStatus === 'other_cx') && (
                      <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                        {cxInfo.name && (
                          <div className="flex items-center gap-1.5">
                            <User size={11} style={{ color: cxInfo.is_my_cx ? '#98CC40' : '#fbbf24' }} />
                            <span className="text-xs font-semibold" style={{ color: '#e8e4ff' }}>{cxInfo.name}</span>
                          </div>
                        )}
                        {cxInfo.address && cxInfo.is_my_cx && <p className="text-[11px] pl-5" style={{ color: '#a0a8d0' }}>{cxInfo.address}</p>}
                        {(cxInfo.city || cxInfo.district) && <p className="text-[11px] pl-5 flex items-center gap-1" style={{ color: '#a0a8d0' }}><MapPin size={9} />{[cxInfo.city, cxInfo.district].filter(Boolean).join(', ')}</p>}

                        {/* View profile details */}
                        {cxInfo.is_my_cx && (
                          <button
                            type="button"
                            onClick={() => setShowCxDetails((prev) => !prev)}
                            className="w-full mt-2 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold"
                            style={{ background: 'rgba(124,58,237,0.10)', border: '1px solid rgba(124,58,237,0.20)', color: '#7c3aed' }}
                          >
                            {showCxDetails ? 'Hide Profile Details' : 'View Profile Details'}
                          </button>
                        )}

                        {/* Show all details if View More is toggled */}
                        {showCxDetails && cxInfo.is_my_cx && (
                          <div className="mt-2 space-y-1 text-xs bg-white/5 rounded p-2 border border-white/10">
                            {cxInfo.phone_2 && <div><span className="font-semibold">Phone 2:</span> {cxInfo.phone_2}</div>}
                            {cxInfo.lead_source && <div><span className="font-semibold">Lead Source:</span> {cxInfo.lead_source}</div>}
                            {cxInfo.address && <div><span className="font-semibold">Address:</span> {cxInfo.address}</div>}
                            {cxInfo.city && <div><span className="font-semibold">City:</span> {cxInfo.city}</div>}
                            {cxInfo.district && <div><span className="font-semibold">District:</span> {cxInfo.district}</div>}
                            {cxInfo.remarks && <div><span className="font-semibold">Remarks:</span> {cxInfo.remarks}</div>}
                          </div>
                        )}

                        {cxInfo.is_my_cx && Array.isArray(cxInfo.recent_orders) && cxInfo.recent_orders.length > 0 && (
                          <div className="space-y-2 pt-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[11px] uppercase tracking-wide text-gray-300">Customer order history</p>
                              <p className="text-[10px]" style={{ color: '#94a3b8' }}>
                                Showing {cxInfo.recent_orders.length} of {cxInfo.history_total ?? cxInfo.recent_orders.length}
                              </p>
                            </div>
                            <div className="space-y-1">
                              {cxInfo.recent_orders.map((order) => (
                                <div key={order.order_number} className="rounded-lg p-2 bg-white/5 border border-white/10 text-[11px]">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-white">{order.order_number}</span>
                                    <span className="text-[10px] uppercase tracking-wide" style={{ color: order.status === 'delivered' ? '#34d399' : order.status === 'returned' ? '#f87171' : '#fbbf24' }}>{order.status.replace('_', ' ')}</span>
                                  </div>
                                  <p className="text-gray-300">{order.quantity} item(s) · {order.description || 'No description'}</p>
                                  {/* Order items breakdown */}
                                  {Array.isArray(order.items) && order.items.length > 0 && (
                                    <div className="mt-1.5 space-y-0.5 pl-2 border-l border-white/10">
                                      {order.items.map((item, idx) => (
                                        <div key={idx} className="flex justify-between text-[10px]">
                                          <span className="text-gray-300 truncate max-w-[120px]">{item.description}</span>
                                          <span className="text-gray-400 ml-2 flex-shrink-0">×{item.quantity} · Rs {Number(item.total).toFixed(0)}</span>
                                        </div>
                                      ))}
                                      <div className="flex justify-between text-[10px] font-semibold pt-0.5 border-t border-white/10">
                                        <span className="text-gray-300">COD Total</span>
                                        <span className="text-amber-300">Rs {Number(order.cod_amount).toFixed(0)}</span>
                                      </div>
                                      <div className="flex justify-between text-[10px]">
                                        <span className="text-gray-300">Delivery</span>
                                        <span className="text-gray-400">Rs {Number(order.delivery_charge || 0).toFixed(0)}</span>
                                      </div>
                                    </div>
                                  )}
                                  <p className="text-gray-400 mt-1">{order.created_at}</p>
                                  {!cxInfo.is_my_cx && order.seller_name && <p className="text-gray-400">Seller: {order.seller_name}</p>}
                                </div>
                              ))}
                            </div>

                            {cxInfo.history_has_more && (
                              <button
                                type="button"
                                onClick={handleViewAllHistory}
                                disabled={cxViewAllLoading}
                                className="w-full mt-2 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold disabled:opacity-60"
                                style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.35)', color: '#93c5fd' }}
                              >
                                  {cxViewAllLoading ? 'Loading full history...' : `View All (${cxInfo.history_total})`}
                              </button>
                            )}
                          </div>
                        )}

                        <button type="button" onClick={fillFromCx} className="w-full mt-2 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold" style={{ background: 'rgba(152,204,64,0.15)', border: '1px solid rgba(152,204,64,0.30)', color: cxInfo.is_my_cx ? '#98CC40' : '#fbbf24' }}>
                          <ClipboardCopy size={12} /> Fill Available Details
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border p-4" style={{ background: 'var(--color-card)', borderColor: 'rgba(139,92,246,0.18)' }}>
              <h3 className="font-semibold text-sm mb-3" style={{ color: '#c4b5fd' }}>Quick Info</h3>
              <div className="space-y-2 text-xs" style={{ color: '#a0a8d0' }}>
                <div className="flex justify-between"><span>Credits available</span><span className="font-bold" style={{ color: '#a78bfa' }}>{creditBalance}</span></div>
                <div className="flex justify-between"><span>Cost per order</span><span className="font-bold" style={{ color: '#e8e4ff' }}>1 credit</span></div>
                <div className="flex justify-between"><span>Items added</span><span className="font-bold" style={{ color: '#e8e4ff' }}>{committedItems.length}</span></div>
              </div>
            </div>

            <div className="rounded-xl border p-4" style={{ background: 'var(--color-card)', borderColor: 'rgba(139,92,246,0.18)' }}>
              <h3 className="font-semibold text-sm mb-3" style={{ color: '#c4b5fd' }}>Products ({products.length})</h3>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {products.map((product) => (
                  <button key={product.id} type="button" onClick={() => populateCurrentItem(product)} className="w-full text-left px-2 py-1.5 rounded text-xs flex justify-between items-center" style={{ color: '#a0a8d0' }} onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(124,58,237,0.12)' }} onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}>
                    <span className="truncate">{product.name}</span>
                    <Plus size={12} className="flex-shrink-0 ml-1" style={{ color: '#7c3aed' }} />
                  </button>
                ))}
                {products.length === 0 && <p className="text-xs" style={{ color: '#6870a0' }}>No products found</p>}
              </div>
            </div>
          </div>
        </div>
      </form>
    </DashboardLayout>
  )
}

export default CreateOrder;
