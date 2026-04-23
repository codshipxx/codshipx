import { useMemo, useRef, useState } from 'react'
import { Upload, Download, AlertCircle, CheckCircle, X, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'

const LEAD_SOURCES = ['Facebook','Instagram','WhatsApp','TikTok','Google','Walk-in','Referral','Other']
const districts = [
  'Colombo','Gampaha','Kalutara','Kandy','Matale','Nuwara Eliya',
  'Galle','Matara','Hambantota','Jaffna','Kilinochchi','Mannar',
  'Mullaitivu','Vavuniya','Puttalam','Kurunegala','Anuradhapura',
  'Polonnaruwa','Badulla','Monaragala','Ratnapura','Kegalle',
  'Trincomalee','Batticaloa','Ampara',
]

const defaultRow = () => ({
  customer_name: '',
  customer_address: '',
  customer_district: '',
  customer_city: '',
  customer_phone: '',
  customer_phone_2: '',
  product_name: '',
  quantity: '1',
  unit_price: '',
  delivery_charge: '350',
  return_charges: '',
  weight: '',
  waybill_number: '',
  lead_source: '',
  seller_note: '',
})

export default function BulkOrders() {
  const fileRef = useRef(null)
  const [leadSource, setLeadSource] = useState('')
  const [rows, setRows] = useState([defaultRow()])
  const [uploading, setUploading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [creatingManual, setCreatingManual] = useState(false)
  const [preview, setPreview] = useState(null)

  const computedRows = useMemo(() => rows.map((row) => ({
    ...row,
    cod_amount: (Number(row.quantity) || 0) * (Number(row.unit_price) || 0),
  })), [rows])

  const validRows = preview?.filter((row) => !row.errors) ?? []
  const invalidRows = preview?.filter((row) => !!row.errors) ?? []

  const downloadTemplate = async () => {
    try {
      const res = await api.get('/seller/bulk/template', { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.download = 'bulk_order_template.csv'
      link.click()
      window.URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download template')
    }
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    const form = new FormData()
    form.append('file', file)
    if (leadSource) form.append('lead_source', leadSource)

    try {
      const res = await api.post('/seller/bulk/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setPreview(res.data.rows || [])
      toast.success(`Parsed ${res.data.total || 0} rows`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleConfirmPreview = async () => {
    if (!validRows.length) {
      toast.error('No valid rows to import')
      return
    }

    setConfirming(true)
    try {
      const res = await api.post('/seller/bulk/confirm', { rows: validRows })
      toast.success(`${res.data.created || 0} orders created!`)
      setPreview(null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Confirm failed')
    } finally {
      setConfirming(false)
    }
  }

  const updateRow = (index, key, value) => {
    setRows((prev) => prev.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row))
  }

  const addRow = () => setRows((prev) => [...prev, defaultRow()])
  const removeRow = (index) => setRows((prev) => prev.length === 1 ? [defaultRow()] : prev.filter((_, rowIndex) => rowIndex !== index))

  const createManualRows = async () => {
    const payloadRows = computedRows
      .filter((row) => row.customer_name && row.customer_address && row.customer_phone && row.customer_city && row.customer_district && row.product_name && Number(row.quantity) > 0 && row.unit_price !== '')
      .map((row) => ({
        customer_name: row.customer_name,
        customer_phone: row.customer_phone,
        customer_phone_2: row.customer_phone_2 || null,
        customer_address: row.customer_address,
        customer_city: row.customer_city,
        customer_district: row.customer_district,
        product_name: row.product_name,
        quantity: Number(row.quantity),
        cod_amount: Number(row.cod_amount),
        delivery_charge: Number(row.delivery_charge || 0),
        return_charges: Number(row.return_charges || 0),
        weight: row.weight ? Number(row.weight) : null,
        waybill_number: row.waybill_number || null,
        lead_source: row.lead_source || leadSource || null,
        seller_note: row.seller_note || null,
        errors: null,
      }))

    if (!payloadRows.length) {
      toast.error('Enter at least one complete row before creating orders')
      return
    }

    setCreatingManual(true)
    try {
      const res = await api.post('/seller/bulk/confirm', { rows: payloadRows })
      toast.success(`${res.data.created || 0} manual bulk orders created!`)
      setRows([defaultRow()])
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create manual rows')
    } finally {
      setCreatingManual(false)
    }
  }

  const thCls = 'px-2 py-2 text-left text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap border-b border-gray-200'
  const tdCls = 'px-1 py-1 align-top'
  const control = 'w-full border border-gray-300 rounded px-2 py-1.5 text-[11px] text-gray-700 focus:outline-none focus:border-blue-400'

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
        <div>
          <h1 className="text-lg font-bold text-gray-800">Bulk Orders</h1>
          <p className="text-sm text-gray-500 mt-1">CSV import and manual multi-row entry both use backend-confirmed row payloads.</p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
          <select value={leadSource} onChange={(e) => setLeadSource(e.target.value)} className="border border-gray-300 rounded px-3 py-2 text-xs text-gray-700 min-w-[170px]">
            <option value="">Lead Source</option>
            {LEAD_SOURCES.map((source) => <option key={source} value={source}>{source}</option>)}
          </select>
          <button type="button" onClick={downloadTemplate} className="flex items-center justify-center gap-1.5 px-3 py-2 rounded text-white text-xs font-semibold" style={{ background: '#1b2642' }}>
            <Download size={13} /> Download Template
          </button>
          <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded text-white text-xs font-semibold cursor-pointer" style={{ background: '#3b5bdb' }}>
            <Upload size={13} /> {uploading ? 'Uploading...' : 'Upload CSV'}
            <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFileUpload} />
          </label>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-4">
        <div className="px-4 py-3 border-b border-gray-100 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-800">Manual Bulk Entry</h2>
            <p className="text-xs text-gray-500">COD is locked and derived from quantity × unit price for each row.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={addRow} className="flex items-center gap-1.5 px-3 py-2 rounded text-white text-xs font-semibold" style={{ background: '#10b981' }}>
              <Plus size={13} /> Add Row
            </button>
            <button type="button" onClick={createManualRows} disabled={creatingManual} className="px-4 py-2 rounded text-white text-xs font-semibold disabled:opacity-50" style={{ background: '#2563eb' }}>
              {creatingManual ? 'Creating...' : 'Create Orders'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[1500px]">
            <thead>
              <tr className="bg-gray-50">
                <th className={thCls}>#</th>
                <th className={thCls}>Customer</th>
                <th className={thCls}>Address</th>
                <th className={thCls}>District</th>
                <th className={thCls}>City</th>
                <th className={thCls}>Phone 1</th>
                <th className={thCls}>Phone 2</th>
                <th className={thCls}>Product</th>
                <th className={thCls}>Qty</th>
                <th className={thCls}>Unit Price</th>
                <th className={thCls}>COD</th>
                <th className={thCls}>Delivery</th>
                <th className={thCls}>Return</th>
                <th className={thCls}>Weight</th>
                <th className={thCls}>Waybill</th>
                <th className={thCls}>Lead Source</th>
                <th className={thCls}>Note</th>
                <th className={thCls}>Action</th>
              </tr>
            </thead>
            <tbody>
              {computedRows.map((row, index) => (
                <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className={`${tdCls} text-center text-xs text-gray-500 w-8`}>{index + 1}</td>
                  <td className={`${tdCls} w-36`}><input value={row.customer_name} onChange={(e) => updateRow(index, 'customer_name', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-48`}><input value={row.customer_address} onChange={(e) => updateRow(index, 'customer_address', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-32`}><select value={row.customer_district} onChange={(e) => updateRow(index, 'customer_district', e.target.value)} className={control}><option value="">Select</option>{districts.map((district) => <option key={district} value={district}>{district}</option>)}</select></td>
                  <td className={`${tdCls} w-28`}><input value={row.customer_city} onChange={(e) => updateRow(index, 'customer_city', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-24`}><input value={row.customer_phone} onChange={(e) => updateRow(index, 'customer_phone', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-24`}><input value={row.customer_phone_2} onChange={(e) => updateRow(index, 'customer_phone_2', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-36`}><input value={row.product_name} onChange={(e) => updateRow(index, 'product_name', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-16`}><input value={row.quantity} onChange={(e) => updateRow(index, 'quantity', e.target.value)} className={`${control} text-center`} type="number" min="1" /></td>
                  <td className={`${tdCls} w-24`}><input value={row.unit_price} onChange={(e) => updateRow(index, 'unit_price', e.target.value)} className={control} type="number" min="0" /></td>
                  <td className={`${tdCls} w-24`}><input value={row.cod_amount.toFixed(2)} disabled className={`${control} bg-gray-100 cursor-not-allowed`} /></td>
                  <td className={`${tdCls} w-20`}><input value={row.delivery_charge} onChange={(e) => updateRow(index, 'delivery_charge', e.target.value)} className={control} type="number" min="0" /></td>
                  <td className={`${tdCls} w-20`}><input value={row.return_charges} onChange={(e) => updateRow(index, 'return_charges', e.target.value)} className={control} type="number" min="0" /></td>
                  <td className={`${tdCls} w-20`}><input value={row.weight} onChange={(e) => updateRow(index, 'weight', e.target.value)} className={control} type="number" min="0" step="0.1" /></td>
                  <td className={`${tdCls} w-24`}><input value={row.waybill_number} onChange={(e) => updateRow(index, 'waybill_number', e.target.value)} className={control} placeholder="Optional" /></td>
                  <td className={`${tdCls} w-32`}><select value={row.lead_source} onChange={(e) => updateRow(index, 'lead_source', e.target.value)} className={control}><option value="">Select</option>{LEAD_SOURCES.map((source) => <option key={source} value={source}>{source}</option>)}</select></td>
                  <td className={`${tdCls} w-36`}><input value={row.seller_note} onChange={(e) => updateRow(index, 'seller_note', e.target.value)} className={control} /></td>
                  <td className={`${tdCls} w-16 text-center`}>
                    <button type="button" onClick={() => removeRow(index)} className="text-red-500 hover:text-red-700 p-1"><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {preview && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-col gap-3 px-4 py-3 border-b border-gray-100 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-gray-800 text-sm">CSV Preview ({preview.length} rows)</span>
              <span className="flex items-center gap-1 text-green-600 text-xs"><CheckCircle size={13}/> {validRows.length} valid</span>
              <span className="flex items-center gap-1 text-red-500 text-xs"><AlertCircle size={13}/> {invalidRows.length} errors</span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={handleConfirmPreview} disabled={confirming || validRows.length === 0} className="px-4 py-2 rounded text-white text-xs font-semibold disabled:opacity-50" style={{ background: '#10b981' }}>
                {confirming ? 'Creating...' : `Confirm ${validRows.length} Orders`}
              </button>
              <button type="button" onClick={() => setPreview(null)} className="p-2 text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[720px]">
              <thead>
                <tr className="bg-gray-50">
                  <th className={thCls}>#</th>
                  <th className={thCls}>Name</th>
                  <th className={thCls}>Phone</th>
                  <th className={thCls}>District</th>
                  <th className={thCls}>COD</th>
                  <th className={thCls}>Error</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row, index) => (
                  <tr key={index} className={`border-b border-gray-100 ${row.errors ? 'bg-red-50' : 'bg-green-50/30'}`}>
                    <td className="px-3 py-2 text-gray-500">{index + 1}</td>
                    <td className="px-3 py-2 text-gray-800">{row.customer_name}</td>
                    <td className="px-3 py-2 text-gray-700">{row.customer_phone}</td>
                    <td className="px-3 py-2 text-gray-700">{row.customer_district}</td>
                    <td className="px-3 py-2 font-semibold text-gray-800">Rs. {Number(row.cod_amount || 0).toLocaleString()}</td>
                    <td className="px-3 py-2 text-red-600">{row.errors || <span className="text-green-600">OK</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
