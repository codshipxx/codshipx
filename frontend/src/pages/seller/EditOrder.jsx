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
const inputBase = 'w-full border rounded px-3 py-2 text-sm focus:outline-none'
const disabledInput = `${inputBase} bg-gray-100 text-gray-500 cursor-not-allowed`

function LabelInput({ label, error, children, required }) {
  return (
    <div>
      <label className="block text-xs text-gray-500 mb-1">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
      {children}
      {error && <p className="text-red-500 text-xs mt-0.5">{error}</p>}
    </div>
  )
}

function blankItem() {
  return { product_id: '', item_code: '', description: '', quantity: '1', selling_price: '', available_qty: '' }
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
  const [items, setItems] = useState([blankItem()])
  const [totalsApplied, setTotalsApplied] = useState(true)
  const [appliedTotals, setAppliedTotals] = useState({ itemsTotal: 0, deliveryCharge: 0, grandTotal: 0 })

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
    () => items.reduce((sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.selling_price) || 0)), 0),
    [items],
  )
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
      setCouriers(courierRes.data || [])
      setWaybillRanges(rangeRes.data || [])
      setItems((o.items || []).length ? (o.items || []).map((item) => ({
        product_id: item.product_id ? String(item.product_id) : '',
        item_code: item.item_code || '',
        description: item.description || '',
        quantity: String(item.quantity || 1),
        selling_price: String(item.selling_price || ''),
        available_qty: '',
      })) : [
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

  const setItemField = (index, field, value) => {
    setItems((prev) => prev.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item))
  }

  const selectProduct = (index, productId) => {
    const product = products.find((entry) => entry.id === Number(productId))
    if (!product) {
      setItemField(index, 'product_id', productId)
      return
    }

    setItems((prev) => prev.map((item, itemIndex) => itemIndex === index ? {
      ...item,
      product_id: String(product.id),
      item_code: product.item_code || '',
      description: product.name || '',
      selling_price: String(product.selling_price ?? ''),
      available_qty: String(product.quantity ?? ''),
    } : item))
  }

  const addItemRow = () => setItems((prev) => [...prev, blankItem()])
  const removeItemRow = (index) => setItems((prev) => prev.length === 1 ? [blankItem()] : prev.filter((_, itemIndex) => itemIndex !== index))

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
    const validItems = items.filter((item) => item.description.trim() && Number(item.quantity) > 0 && item.selling_price !== '')
    if (!validItems.length) {
      toast.error('Add at least one valid order item')
      return
    }

    const resolvedCodAmount = data.payment_type === 'cod'
      ? liveGrandTotal
      : data.payment_type === 'discounted_cod'
        ? Number(data.cod_amount || 0)
        : 0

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
              <h3 className="font-semibold text-gray-800 mb-4 text-sm">Customer and Order Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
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
                <LabelInput label="Customer Name"><input {...register('customer_name')} className={inputBase} /></LabelInput>
                <LabelInput label="Order Address"><input {...register('customer_address')} className={inputBase} /></LabelInput>
                <LabelInput label="Deliver">
                  <select {...register('deliver_id')} className={inputBase}>
                    <option value="">Select Deliver</option>
                    {couriers.map((courier) => <option key={courier} value={courier}>{courier}</option>)}
                  </select>
                </LabelInput>
                <LabelInput label="City"><input {...register('customer_city')} className={inputBase} /></LabelInput>
                <LabelInput label="District"><select {...register('customer_district')} className={inputBase}><option value="">Select District</option>{districts.map((district) => <option key={district} value={district}>{district}</option>)}</select></LabelInput>
              </div>

              <div className="border-t border-gray-200 mt-4 pt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
                <LabelInput label="Waybill ID"><input {...register('waybill_number')} disabled className={disabledInput} /></LabelInput>
                <LabelInput label="Order Number"><input {...register('order_number')} disabled className={disabledInput} /></LabelInput>
                <LabelInput label="Weight (Kg)"><input {...register('weight')} type="number" step="0.1" min="0" className={inputBase} /></LabelInput>
                <LabelInput label="Delivery Charge"><input {...register('delivery_charge')} type="number" min="0" className={inputBase} /></LabelInput>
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
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-3">
                <h3 className="font-semibold text-gray-800 text-sm">Order Items</h3>
                <button type="button" onClick={addItemRow} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-white text-sm font-semibold" style={{ background: '#3b5bdb' }}>
                  <Plus size={14} /> Add Row
                </button>
              </div>

              <div className="space-y-2">
                {items.map((item, index) => {
                  const lineTotal = (Number(item.quantity) || 0) * (Number(item.selling_price) || 0)
                  return (
                    <div key={`item-${index}`} className="grid grid-cols-12 gap-2 rounded-lg border border-gray-200 p-2 items-start">
                      <div className="col-span-12 md:col-span-2">
                        <label className="block text-[10px] text-gray-500 font-medium uppercase mb-1">Item Code</label>
                        <div className="space-y-2">
                          <select value={item.product_id} onChange={(e) => selectProduct(index, e.target.value)} className={inputBase}>
                            <option value="">Select Product</option>
                            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                          </select>
                          <input value={item.item_code} onChange={(e) => setItemField(index, 'item_code', e.target.value)} className={inputBase} placeholder="Item code" />
                        </div>
                      </div>
                      <div className="col-span-12 md:col-span-4">
                        <label className="block text-[10px] text-gray-500 font-medium uppercase mb-1">Description / Warranty</label>
                        <input value={item.description} onChange={(e) => setItemField(index, 'description', e.target.value)} className={inputBase} placeholder="Description" />
                      </div>
                      <div className="col-span-4 md:col-span-1">
                        <label className="block text-[10px] text-gray-500 font-medium uppercase mb-1">Ava. Qty</label>
                        <input value={item.available_qty} disabled className={disabledInput} />
                      </div>
                      <div className="col-span-4 md:col-span-1">
                        <label className="block text-[10px] text-gray-500 font-medium uppercase mb-1">Qty</label>
                        <input value={item.quantity} onChange={(e) => setItemField(index, 'quantity', e.target.value)} type="number" min="1" className={inputBase} />
                      </div>
                      <div className="col-span-4 md:col-span-2">
                        <label className="block text-[10px] text-gray-500 font-medium uppercase mb-1">Selling Price</label>
                        <input value={item.selling_price} onChange={(e) => setItemField(index, 'selling_price', e.target.value)} type="number" min="0" className={inputBase} />
                      </div>
                      <div className="col-span-8 md:col-span-1">
                        <label className="block text-[10px] text-gray-500 font-medium uppercase mb-1">Total</label>
                        <div className="px-3 py-2 text-right text-sm font-semibold text-gray-800">{lineTotal.toFixed(2)}</div>
                      </div>
                      <div className="col-span-4 md:col-span-1 flex items-end justify-end h-full">
                        <button type="button" onClick={() => removeItemRow(index)} className="text-red-500 hover:text-red-700 p-2"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-gray-100 space-y-1">
                <div className="flex justify-end gap-4 text-sm"><span className="text-gray-500">Total Amount</span><span className="font-semibold text-gray-800 w-24 text-right">{displayedItemsTotal.toFixed(2)}</span></div>
                <div className="flex justify-end gap-4 text-sm"><span className="text-gray-500">Delivery Charge</span><span className="font-semibold text-gray-800 w-24 text-right">{displayedDeliveryCharge.toFixed(2)}</span></div>
                <div className="flex justify-end gap-4 border-t border-gray-200 pt-2 mt-2"><span className="font-bold text-gray-800">Grand Total</span><span className="font-bold text-gray-900 w-24 text-right">{displayedGrandTotal.toFixed(2)}</span></div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-gray-500">Totals update automatically as you edit items.</p>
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
              <button type="button" onClick={() => window.open(`/seller/orders/${id}/waybill`, '_blank')} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded text-white text-sm font-semibold" style={{ background: '#2563eb' }}>
                <Printer size={15} /> Print Waybill
              </button>
              <button type="button" onClick={() => window.open(`/seller/orders/${id}/invoice`, '_blank')} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded text-white text-sm font-semibold" style={{ background: '#1b2642' }}>
                <Download size={15} /> Download Invoice
              </button>
            </div>
          </div>
        </div>
      </form>
    </DashboardLayout>
  )
}
