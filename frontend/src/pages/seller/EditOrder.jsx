import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2, Printer, Download } from 'lucide-react'
import { useForm } from 'react-hook-form'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import toast from 'react-hot-toast'

const districts = [
  'Colombo','Gampaha','Kalutara','Kandy','Matale','Nuwara Eliya',
  'Galle','Matara','Hambantota','Jaffna','Kilinochchi','Mannar',
  'Mullaitivu','Vavuniya','Puttalam','Kurunegala','Anuradhapura',
  'Polonnaruwa','Badulla','Monaragala','Ratnapura','Kegalle',
  'Trincomalee','Batticaloa','Ampara',
]

const LEAD_SOURCES = ['Facebook','Instagram','WhatsApp','TikTok','Google','Walk-in','Referral','Other']
const inputBase = 'w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white text-gray-800 transition-all'
const disabledInput = 'w-full border-2 border-dashed border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 text-gray-400 cursor-not-allowed select-none'

function LabelInput({ label, error, children, required }) {
  return (
    <div>
      <label className="block text-xs text-gray-500 mb-1">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
      {children}
      {error && <p className="text-red-500 text-xs mt-0.5">{error}</p>}
    </div>
  )
}

const blankItem = {
  product_id: '',
  item_code: '',
  description: '',
  available_qty: '',
  quantity: '1',
  selling_price: '',
}

export default function EditOrder() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [products, setProducts] = useState([])
  const [couriers, setCouriers] = useState([])
  const [waybillRanges, setWaybillRanges] = useState([])
  const [order, setOrder] = useState(null)
  const [committedItems, setCommittedItems] = useState([])
  const [currentItem, setCurrentItem] = useState(blankItem)
  const [itemError, setItemError] = useState('')
  const [initialReservedByProduct, setInitialReservedByProduct] = useState({})
  const [totalsApplied, setTotalsApplied] = useState(true)
  const [appliedTotals, setAppliedTotals] = useState({ itemsTotal: 0, deliveryCharge: 0, grandTotal: 0 })
  const [lowStockThreshold, setLowStockThreshold] = useState(10)
  const [citySuggestions, setCitySuggestions] = useState([])
  const [showCitySuggestions, setShowCitySuggestions] = useState(false)
  const cityTimerRef = useRef(null)

  const { register, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm({
    defaultValues: {
      payment_type: 'cod',
      delivery_charge: '',
      return_charges: '',
      old_waybill_id: '',
      remarks: '',
      cod_amount: '',
    },
  })

  const watchDelivery = Number(watch('delivery_charge') || 0)
  const watchPaymentType = watch('payment_type')
  const watchCodAmount = watch('cod_amount')
  const isDiscounted = watchPaymentType === 'discounted_cod'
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

  const getEffectiveBaseQty = (productId) => {
    const normalizedId = Number(productId || 0)
    if (!normalizedId) return 0
    const product = products.find((entry) => entry.id === normalizedId)
    if (!product) return 0
    const restoredFromOrder = Number(initialReservedByProduct[normalizedId] || 0)
    return Math.max(0, Number(product.quantity || 0) + restoredFromOrder)
  }

  const getAvailableQtyForProduct = (productId) => {
    const normalizedId = Number(productId || 0)
    if (!normalizedId) return 0
    const baseQty = getEffectiveBaseQty(normalizedId)
    const committedQty = Number(committedQtyByProduct[normalizedId] || 0)
    return Math.max(0, baseQty - committedQty)
  }

  const liveGrandTotal = useMemo(() => (watchPaymentType === 'free' ? 0 : itemsTotal) + watchDelivery, [itemsTotal, watchDelivery, watchPaymentType])
  // On edit page, always show live totals — no need to press Total+
  const displayedItemsTotal = itemsTotal
  const displayedDeliveryCharge = watchDelivery
  const displayedGrandTotal = liveGrandTotal

  useEffect(() => {
    Promise.all([
      api.get(`/seller/orders/${id}`),
      api.get('/seller/products').catch(() => ({ data: { data: [] } })),
      api.get('/seller/waybill-ranges/couriers').catch(() => ({ data: [] })),
      api.get('/seller/waybill-ranges').catch(() => ({ data: [] })),
    ]).then(([orderRes, prodRes, courierRes, rangeRes]) => {
      const o = orderRes.data
      setOrder(o)
      setProducts(prodRes.data.data || prodRes.data || [])
      setLowStockThreshold(Number(prodRes.data.low_stock_threshold || 10))
      setCouriers(courierRes.data || [])
      setWaybillRanges(rangeRes.data || [])
      const productById = new Map((prodRes.data.data || prodRes.data || []).map((product) => [Number(product.id), product]))
      const reservedByProduct = (o.items || []).reduce((acc, item) => {
        const productId = Number(item.product_id || 0)
        if (!productId) return acc
        acc[productId] = (acc[productId] || 0) + Number(item.quantity || 0)
        return acc
      }, {})
      setInitialReservedByProduct(reservedByProduct)
      setCommittedItems((o.items || []).length ? (o.items || []).map((item) => {
        const matchedProduct = item.product_id ? productById.get(Number(item.product_id)) : null
        const restoredForProduct = Number(reservedByProduct[Number(item.product_id || 0)] || 0)
        return {
          product_id: item.product_id ? String(item.product_id) : '',
          item_code: item.item_code || matchedProduct?.item_code || '',
          description: item.description || matchedProduct?.name || '',
          quantity: String(item.quantity || 1),
          selling_price: String(item.selling_price || matchedProduct?.selling_price || ''),
          available_qty: matchedProduct?.quantity !== undefined ? String(Number(matchedProduct.quantity) + restoredForProduct) : '',
        }
      }) : [
        // Fallback: build one item row from the order's own fields
        {
          product_id: '',
          item_code: '',
          description: o.product_name || o.product_description || '',
          quantity: String(o.quantity || 1),
          selling_price: String(
            o.payment_type === 'free' || o.payment_type === 'prepaid'
              ? 0
              : Math.max(0, Number(o.cod_amount || 0) - Number(o.delivery_charge || 0))
          ),
          available_qty: '',
        },
      ])
      setCurrentItem(blankItem)
      setItemError('')
      reset({
        customer_phone: (o.customer_phone || '').replace(/^0/, ''),
        customer_phone_2: (o.customer_phone_2 || o.customer_alt_phone || '').replace(/^0/, ''),
        customer_name: o.customer_name || '',
        customer_address: o.customer_address || '',
        customer_city: o.customer_city || '',
        customer_district: o.customer_district || '',
        deliver_id: o.deliver_id || '',
        weight: o.weight || '',
        delivery_charge: o.delivery_charge || '',
        actual_delivery_charge: o.actual_delivery_charge || '',
        return_charges: o.return_charges || '',
        payment_type: o.payment_type || 'cod',
        cod_amount: o.payment_type === 'discounted_cod' ? String(o.cod_amount || '') : String(o.cod_amount || ''),
        old_waybill_id: o.waybill_number || '',
        lead_source: o.lead_source || '',
        remarks: o.dispatch_remarks || '',
        order_number: o.order_number || '',
        waybill_number: o.courier_waybill_id || o.waybill_number || '',
      })
      const loadedItemsTotal = (o.items || []).reduce((sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.selling_price) || 0)), 0)
      const loadedDelivery = Number(o.delivery_charge || 0)
      const loadedGrandTotal = (o.payment_type === 'free' ? 0 : loadedItemsTotal) + loadedDelivery
      setAppliedTotals({ itemsTotal: loadedItemsTotal, deliveryCharge: loadedDelivery, grandTotal: loadedGrandTotal })
      setTotalsApplied(true)
    }).catch(() => toast.error('Failed to load order'))
      .finally(() => setLoading(false))
  }, [id, reset])

  const prevPaymentType = useRef(null)
  useEffect(() => {
    if (prevPaymentType.current === null) {
      prevPaymentType.current = watchPaymentType
      return
    }
    if (prevPaymentType.current === watchPaymentType) return
    prevPaymentType.current = watchPaymentType
    setTotalsApplied(false)
    if (watchPaymentType === 'prepaid' || watchPaymentType === 'free') {
      setValue('cod_amount', '0')
    } else if (watchPaymentType === 'cod') {
      setValue('cod_amount', '')
    }
  }, [watchPaymentType, setValue])

  const setCurrentItemField = (field, value) => {
    setCurrentItem((prev) => ({ ...prev, [field]: value }))
  }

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
      } catch {
        setCitySuggestions([])
      }
    }, 200)
  }

  const selectCity = (item) => {
    setValue('customer_city', item.city, { shouldDirty: true, shouldTouch: true, shouldValidate: true })
    setValue('customer_district', item.district, { shouldDirty: true, shouldTouch: true, shouldValidate: true })
    setCitySuggestions([])
    setShowCitySuggestions(false)
  }

  useEffect(() => {
    if (!currentItem.product_id) return
    const availableQty = getAvailableQtyForProduct(currentItem.product_id)
    setCurrentItem((prev) => {
      const nextAvailable = String(availableQty)
      if (prev.available_qty === nextAvailable) return prev
      return { ...prev, available_qty: nextAvailable }
    })
  }, [currentItem.product_id, committedQtyByProduct, products, initialReservedByProduct])

  const hydrateCurrentItemFromProduct = (productId) => {
    const product = products.find((entry) => entry.id === Number(productId))
    if (!product) {
      setCurrentItemField('product_id', productId)
      return
    }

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

      if (available <= 0 || requested > available) {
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
    setAppliedTotals({ itemsTotal, deliveryCharge: watchDelivery, grandTotal: liveGrandTotal })
    setTotalsApplied(true)
    if (watchPaymentType === 'cod') {
      setValue('cod_amount', liveGrandTotal.toFixed(2))
    } else if (watchPaymentType === 'discounted_cod') {
      if (!watchCodAmount || Number(watchCodAmount) === 0) setValue('cod_amount', liveGrandTotal.toFixed(2))
    } else {
      setValue('cod_amount', '0')
    }
  }

  const onSubmit = async (data) => {
    const validItems = committedItems.filter((item) => item.description.trim() && Number(item.quantity) > 0 && item.selling_price !== '')
    if (!validItems.length) {
      toast.error('Add at least one valid order item')
      return
    }

    const resolvedCodAmount = data.payment_type === 'cod'
      ? liveGrandTotal
      : data.payment_type === 'discounted_cod'
        ? Number(data.cod_amount || 0)
        : 0

    const requestedByProduct = validItems.reduce((acc, item) => {
      const productId = Number(item.product_id || 0)
      if (!productId) return acc
      acc[productId] = (acc[productId] || 0) + Number(item.quantity || 0)
      return acc
    }, {})

    for (const [productId, requested] of Object.entries(requestedByProduct)) {
      const available = getEffectiveBaseQty(Number(productId))
      if (available <= 0 || Number(requested) > available) {
        toast.error('No stock available for required quantity.')
        setItemError('No stock available for required quantity.')
        return
      }
    }

    setSaving(true)
    try {
      const response = await api.patch(`/seller/orders/${id}`, {
        ...data,
        cod_amount: resolvedCodAmount,
        delivery_charge: watchDelivery,
        customer_phone: data.customer_phone ? `0${data.customer_phone}` : '',
        customer_phone_2: data.customer_phone_2 ? `0${data.customer_phone_2}` : '',
        items: validItems.map((item) => ({
          product_id: item.product_id || null,
          item_code: item.item_code || '',
          description: item.description,
          quantity: Number(item.quantity),
          selling_price: Number(item.selling_price),
        })),
      })
      if (response.data?.sync_status === 'failed') {
        toast.error(response.data?.sync_message || 'Order updated, but FDE sync failed')
      } else if (response.data?.sync_status === 'success') {
        toast.success('Order updated and synced to FDE')
      } else {
        toast.success('Order updated successfully')
      }
      navigate(`/seller/orders/${id}/view`)
    } catch (e) {
      const msg = e.response?.data?.message || e.response?.data?.errors
      toast.error(typeof msg === 'object' ? Object.values(msg).flat()[0] : msg || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handlePrintWaybill = async () => {
    try {
      const res = await api.get(`/seller/orders/${id}/waybill`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const iframe = document.createElement('iframe')
      iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;'
      iframe.src = url
      document.body.appendChild(iframe)
      iframe.onload = () => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print() } catch {
          window.open(url, '_blank')
        }
        setTimeout(() => {
          document.body.removeChild(iframe)
          window.URL.revokeObjectURL(url)
        }, 60000)
      }
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate waybill')
    }
  }

  const handleDownloadInvoice = async () => {
    try {
      const res = await api.get(`/seller/orders/${id}/invoice`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `invoice-${order?.order_number || id}.pdf`
      a.click()
      setTimeout(() => window.URL.revokeObjectURL(url), 1000)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to download invoice')
    }
  }

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><div className="spinner" /></div></DashboardLayout>
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="p-1.5 rounded text-gray-500 hover:bg-gray-100">
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-lg font-bold text-gray-800">Edit Order #{order?.order_number}</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-4">
          <div className="space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold mb-4 text-sm text-gray-700">Enter Customer Details and Order Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                <LabelInput label="Phone 1" required error={errors.customer_phone?.message}>
                  <div className="flex">
                    <span className="px-2 py-2 bg-gray-100 border border-gray-300 border-r-0 rounded-l text-gray-600 text-sm">0</span>
                    <input {...register('customer_phone', { required: 'Required', pattern: { value: /^[0-9]{9}$/, message: 'Enter 9 digits after 0' } })} className="flex-1 border border-gray-300 rounded-r px-3 py-2 text-sm" />
                  </div>
                </LabelInput>
                <LabelInput label="Phone 2" error={errors.customer_phone_2?.message}>
                  <div className="flex">
                    <span className="px-2 py-2 bg-gray-100 border border-gray-300 border-r-0 rounded-l text-gray-600 text-sm">0</span>
                    <input {...register('customer_phone_2', { pattern: { value: /^([0-9]{9})?$/, message: 'Enter 9 digits after 0' } })} className="flex-1 border border-gray-300 rounded-r px-3 py-2 text-sm" />
                  </div>
                </LabelInput>
                <LabelInput label="Customer Name" required error={errors.customer_name?.message}><input {...register('customer_name', { required: 'Customer name is required' })} className={inputBase} placeholder="Kamal Perera" /></LabelInput>
                <LabelInput label="Order Address" required error={errors.customer_address?.message}><input {...register('customer_address', { required: 'Address is required' })} className={inputBase} placeholder="123 Main Street, Colombo 03" /></LabelInput>
                <LabelInput label="Deliver" required error={errors.deliver_id?.message}>
                  <select {...register('deliver_id', { required: 'Deliver is required' })} className={inputBase}>
                    <option value="">Select Deliver</option>
                    {couriers.map((courier) => <option key={courier} value={courier}>{courier}</option>)}
                  </select>
                </LabelInput>
                <LabelInput label="City" required error={errors.customer_city?.message}>
                  <div className="relative">
                    <input
                      {...register('customer_city', { required: 'City is required' })}
                      value={watch('customer_city')}
                      onChange={(e) => handleCityInput(e.target.value)}
                      onBlur={() => setTimeout(() => setShowCitySuggestions(false), 150)}
                      className={inputBase}
                      placeholder="Colombo"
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
                </LabelInput>
                <LabelInput label="District" required error={errors.customer_district?.message}><select {...register('customer_district', { required: 'District required' })} className={inputBase}><option value="">Select District</option>{districts.map((district) => <option key={district} value={district}>{district}</option>)}</select></LabelInput>
              </div>

              <div className="border-t border-orange-300 mt-4 pt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
                <LabelInput label="Waybill ID"><input {...register('waybill_number')} disabled className={disabledInput} /></LabelInput>
                <div className="xl:col-span-2">
                  <LabelInput label="Order Number"><input {...register('order_number')} disabled className={disabledInput + ' font-mono text-sm'} /></LabelInput>
                </div>
                <LabelInput label="Weight (Kg)" required error={errors.weight?.message}>
                  <input
                    {...register('weight', {
                      required: 'Weight is required',
                      validate: (value) => Number(value) > 0 || 'Weight must be greater than 0',
                    })}
                    type="number"
                    step="0.1"
                    min="0"
                    className={inputBase}
                    placeholder="0.5"
                  />
                </LabelInput>
                <LabelInput label="Delivery Charge" required error={errors.delivery_charge?.message}><input {...register('delivery_charge', { required: 'Delivery charge is required' })} type="number" min="0" className={inputBase} placeholder="450" /></LabelInput>
                <LabelInput label="Actual Delivery Charge"><input value={order?.actual_delivery_charge || 'Auto'} disabled className={disabledInput} /></LabelInput>
                <LabelInput label="Return Charges"><input {...register('return_charges')} type="number" min="0" className={inputBase} /></LabelInput>
                <LabelInput label="Payment Type">
                  <select {...register('payment_type')} className={inputBase}>
                    <option value="cod">COD</option>
                    <option value="discounted_cod">Discounted COD</option>
                    <option value="prepaid">Prepaid</option>
                    <option value="free">Free</option>
                  </select>
                </LabelInput>
                <LabelInput label="COD Amount">
                  <input
                    {...register('cod_amount', {
                      validate: (value) => watchPaymentType !== 'discounted_cod' || value !== '' || 'COD amount is required for discounted COD',
                    })}
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={watchPaymentType !== 'discounted_cod'}
                    className={watchPaymentType === 'discounted_cod' ? inputBase : disabledInput}
                    placeholder={watchPaymentType === 'discounted_cod' ? 'Enter COD amount' : ''}
                  />
                </LabelInput>
                <LabelInput label="Old Waybill ID">
                  <select {...register('old_waybill_id')} className={inputBase}>
                    <option value="">Select old waybill</option>
                    {waybillRanges.map((range) => <option key={range.id} value={range.waybill_start}>{range.deliver_company} - {range.waybill_start}</option>)}
                  </select>
                </LabelInput>
                <LabelInput label="Lead Source"><select {...register('lead_source')} className={inputBase}><option value="">Select Lead Source</option>{LEAD_SOURCES.map((source) => <option key={source} value={source}>{source}</option>)}</select></LabelInput>
                <LabelInput label="Remarks"><input {...register('remarks')} className={inputBase} /></LabelInput>
              </div>

              {isDiscounted && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-800">Discounted COD lets you edit the COD Amount manually after pressing Total +.</p>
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
                  <input value={currentItem.quantity} onChange={(e) => setCurrentItemField('quantity', e.target.value)} type="number" min="1" className={inputBase} />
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
                    ? 'No stock available for required quantity.'
                    : `Low stock warning: only ${currentItem.available_qty} item(s) left for this product.`}
                </p>
              )}

              {itemError && <p className="text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2 text-xs mb-3">{itemError}</p>}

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
                  <p className="text-xs text-amber-700">Totals update automatically as you edit items.</p>
                  <button type="button" onClick={applyTotals} className="px-4 py-2 rounded text-sm font-semibold text-white bg-blue-600">
                    Total +
                  </button>
                </div>
              </div>

              <div className="flex justify-end mt-4">
                <button type="submit" disabled={saving} className="px-6 py-2 rounded text-white font-semibold text-sm disabled:opacity-50" style={{ background: '#10b981' }}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
              <button type="button" onClick={() => navigate('/seller/orders/new')} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded text-white text-sm font-semibold" style={{ background: '#3b5bdb' }}>
                <Plus size={15} /> Add New Order
              </button>
              <button type="button" onClick={handlePrintWaybill} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded text-white text-sm font-semibold" style={{ background: '#2563eb' }}>
                <Printer size={15} /> Print Waybill
              </button>
              <button type="button" onClick={handleDownloadInvoice} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded text-white text-sm font-semibold" style={{ background: '#1b2642' }}>
                <Download size={15} /> Download Invoice
              </button>
            </div>
          </div>
        </div>
      </form>
    </DashboardLayout>
  )
}
