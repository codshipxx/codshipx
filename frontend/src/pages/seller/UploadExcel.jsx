import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Upload, Eye, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import api from '@/utils/api'
import toast from 'react-hot-toast'

export default function UploadExcel() {
  const fileRef = useRef()
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [uploading, setUploading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [csvFile, setCsvFile] = useState(null)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  const downloadTemplate = async () => {
    try {
      const res = await api.get('/seller/bulk/template', { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url; a.download = 'bulk_order_template.csv'; a.click()
      window.URL.revokeObjectURL(url)
    } catch { toast.error('Failed to download template') }
  }

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCsvFile(file)
    setUploading(true)
    const form = new FormData()
    form.append('file', file)
    try {
      const res = await api.post('/seller/bulk/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setRows(Array.isArray(res.data) ? res.data : [])
      toast.success(`Parsed ${res.data.length} rows`)
      setPage(1)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleConfirm = async () => {
    if (!csvFile) return toast.error('Upload a file first')
    setConfirming(true)
    const form = new FormData()
    form.append('file', csvFile)
    try {
      const res = await api.post('/seller/bulk/confirm', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success(`${res.data.created || 0} orders created!`)
      setRows([]); setCsvFile(null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Confirm failed')
    } finally { setConfirming(false) }
  }

  const handleDeleteRow = (i) => {
    setRows(prev => prev.filter((_, idx) => idx !== i))
  }

  const totalPages = Math.ceil(rows.length / perPage)
  const paginatedRows = rows.slice((page - 1) * perPage, page * perPage)

  const thCls = 'px-2 py-2 text-left text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap border-b border-gray-200'
  const tdCls = 'px-2 py-2 text-xs text-gray-700 whitespace-nowrap'

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold text-gray-800">Upload Excel</h1>
        <div className="flex items-center gap-2">
          <select value={perPage} onChange={e => { setPerPage(Number(e.target.value)); setPage(1) }}
            className="border border-gray-300 rounded px-2 py-1 text-xs text-gray-700">
            {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <button onClick={downloadTemplate}
            className="flex items-center gap-1.5 px-3 py-2 rounded text-white text-xs font-semibold"
            style={{ background: '#1b2642' }}>
            <Download size={13} /> DOWNLOAD TEMPLATE
          </button>
        </div>
      </div>

      {/* Upload section */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
        <div className="flex items-center gap-4">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Uploaded File</label>
            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 border border-gray-300 rounded text-xs text-gray-700 cursor-pointer hover:bg-gray-50">
                Choose File
                <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleUpload} />
              </label>
              <span className="text-xs text-gray-500">{csvFile ? csvFile.name : 'NO FILE CHOSEN'}</span>
            </div>
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="px-6 py-2 rounded text-white text-sm font-semibold disabled:opacity-50"
            style={{ background: '#3b5bdb' }}>
            {uploading ? 'Uploading...' : 'UPLOAD'}
          </button>
        </div>

        {rows.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100 flex gap-2">
            <span className="text-sm text-gray-600">{rows.length} rows loaded</span>
            <button onClick={handleConfirm} disabled={confirming}
              className="ml-auto px-4 py-2 rounded text-white text-sm font-semibold disabled:opacity-50"
              style={{ background: '#10b981' }}>
              {confirming ? 'Creating orders...' : `Confirm & Create Orders (${rows.filter(r => !r.error).length} valid)`}
            </button>
          </div>
        )}
      </div>

      {/* Preview table */}
      {rows.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50">
                  <th className={thCls}>Deliver</th>
                  <th className={thCls}>Waybill ID</th>
                  <th className={thCls}>Order Number</th>
                  <th className={thCls}>Customer Name</th>
                  <th className={thCls}>Order Address</th>
                  <th className={thCls}>District</th>
                  <th className={thCls}>City Name</th>
                  <th className={thCls}>Phone 1</th>
                  <th className={thCls}>Phone 2</th>
                  <th className={thCls}>Weight</th>
                  <th className={thCls}>Return Charges</th>
                  <th className={thCls}>Delivery Charge</th>
                  <th className={thCls}>Actual Delivery</th>
                  <th className={thCls}>Item Code</th>
                  <th className={thCls}>Quantity</th>
                  <th className={thCls}>All Order History</th>
                  <th className={thCls}>Our Order History</th>
                  <th className={thCls}>Errors</th>
                  <th className={thCls}>Edited</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((row, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className={tdCls}>{row.deliver || '2'}</td>
                    <td className={tdCls + ' font-mono text-blue-700'}>{row.waybill_id}</td>
                    <td className={tdCls}>{row.order_number}</td>
                    <td className={tdCls}>{row.customer_name}</td>
                    <td className={tdCls + ' max-w-[120px] truncate'}>{row.address}</td>
                    <td className={tdCls}>{row.district}</td>
                    <td className={tdCls}>{row.city}</td>
                    <td className={tdCls}>{row.phone1}</td>
                    <td className={tdCls}>{row.phone2}</td>
                    <td className={tdCls}>{row.weight}</td>
                    <td className={tdCls}>{row.return_charges}</td>
                    <td className={tdCls}>{row.delivery_charge}</td>
                    <td className={tdCls}>{row.actual_delivery}</td>
                    <td className={tdCls}>{row.item_code}</td>
                    <td className={tdCls}>{row.quantity}</td>
                    <td className={tdCls + ' text-center'}>
                      <button className="w-5 h-5 rounded-full bg-blue-600 text-white text-[9px] font-bold inline-flex items-center justify-center">1</button>
                    </td>
                    <td className={tdCls + ' text-center'}>
                      <button className="w-5 h-5 rounded-full bg-blue-600 text-white text-[9px] font-bold inline-flex items-center justify-center">1</button>
                    </td>
                    <td className="px-2 py-2">
                      {row.error ? (
                        <div className="bg-red-100 text-red-700 text-[10px] rounded px-2 py-1 max-w-[180px]">
                          {row.error}
                        </div>
                      ) : (
                        <span className="text-green-600 text-xs">✓ OK</span>
                      )}
                    </td>
                    <td className={tdCls}>
                      <div className="flex gap-1">
                        <button onClick={() => navigate(`/seller/orders/upload-excel/edit/${i}`)}
                          title="Edit" className="p-1 rounded text-gray-500 hover:bg-gray-100">
                          <Edit2 size={12} />
                        </button>
                        <button onClick={() => handleDeleteRow(i)}
                          title="Delete" className="p-1 rounded text-red-500 hover:bg-red-50">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                Showing {((page - 1) * perPage) + 1}–{Math.min(page * perPage, rows.length)} of {rows.length}
              </span>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => p - 1)} disabled={page === 1}
                  className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-40">
                  <ChevronLeft size={14} />
                </button>
                <span className="px-3 py-1 bg-blue-600 text-white text-xs rounded">{page}</span>
                <button onClick={() => setPage(p => p + 1)} disabled={page === totalPages}
                  className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-40">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  )
}
