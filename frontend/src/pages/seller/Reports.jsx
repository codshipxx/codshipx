import { useState, useCallback, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import api from '@/services/api'
import DashboardLayout from '@/components/layout/DashboardLayout'
import toast from 'react-hot-toast'
import { Download, Search } from 'lucide-react'

// ── constants ────────────────────────────────────────────────────
const SUBCATEGORIES = [
  { key: 'orders',        label: 'Order Report' },
  { key: 'inventory',     label: 'Inventory Report' },
  { key: 'delivery',      label: 'Delivery Report' },
  { key: 'grn',           label: 'GRN Report' },
  { key: 'expenses',      label: 'Expenses Report' },
  { key: 'income',        label: 'Income Report' },
  { key: 'customers',     label: 'Customer Report' },
  { key: 'profit-loss',   label: 'P & L Report' },
  { key: 'item-pl',       label: 'Item P & L Report' },
]

const ORDER_STATUSES = ['pending','confirmed','processing','dispatched','in_transit','out_for_delivery','delivered','returned','return_received','exchange','cancelled']
const SL_DISTRICTS = ['Colombo','Gampaha','Kalutara','Kandy','Matale','Nuwara Eliya','Galle','Matara','Hambantota','Jaffna','Kilinochchi','Mannar','Vavuniya','Mullaitivu','Batticaloa','Ampara','Trincomalee','Kurunegala','Puttalam','Anuradhapura','Polonnaruwa','Badulla','Moneragala','Ratnapura','Kegalle']
const LEAD_SOURCES  = ['Facebook','Instagram','Google','WhatsApp','TikTok','YouTube','Website','Referral','Other']
const PAYMENT_TYPES = ['cod','prepaid']
const EXPENSE_CATEGORIES = ['Products Purchasing','Fuel costs','Maintenance and repairs','Insurance (auto insurance)','Lease or rental payments','Wages and salaries','Packaging materials (Shipping Bags, boxes, tape, bubble wrap, label & sticker)','Office supplies (computers, printers, paper, ink, pens)','Other']

// ── styles ────────────────────────────────────────────────────────
const inp = 'w-full rounded px-3 py-2 text-sm focus:outline-none'
const th  = 'px-3 py-2 text-left text-xs font-semibold whitespace-nowrap border-b'
const td  = 'px-3 py-2 text-xs whitespace-nowrap'
const filterCard = { background: 'var(--color-card)', border: '1px solid rgba(139,92,246,0.18)' }

// ── helper: export CSV ─────────────────────────────────────────────
function csvDownload(headers, rows, filename) {
  const csv = [headers, ...rows].map(r => r.map(c => `"${c ?? ''}"`).join(',')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
  a.download = filename; a.click()
}

// ── shared filter row ──────────────────────────────────────────────
function FilterRow({ filters, setF, onSearch, onExport, children, loading }) {
  return (
    <div className="rounded-xl p-4" style={filterCard}>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {children}
      </div>
      <div className="flex justify-end gap-2 mt-3">
        <button onClick={onSearch} disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded text-sm font-bold disabled:opacity-50"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: '#fff' }}>
          <Search size={13} /> SEARCH
        </button>
        {onExport && (
          <button onClick={onExport}
            className="flex items-center gap-2 px-4 py-2 rounded text-sm font-bold"
            style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>
            <Download size={13} /> DOWNLOAD
          </button>
        )}
      </div>
    </div>
  )
}

// ── shared results table ───────────────────────────────────────────
function ResultTable({ cols, rows, loading, emptyMsg }) {
  return (
    <div className="rounded-xl overflow-hidden" style={filterCard}>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {cols.map(c => (
                <th key={c} className={th} style={{ color: '#7c3aed', borderColor: 'rgba(139,92,246,0.15)', background: 'rgba(124,58,237,0.05)' }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={cols.length} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>Searching...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={cols.length} className="text-center py-8 text-xs" style={{ color: '#6870a0' }}>{emptyMsg || 'No results. Use filters above and click SEARCH.'}</td></tr>
            ) : rows.map((r, i) => (
              <tr key={i} style={{ borderBottom: '1px solid rgba(139,92,246,0.08)' }} className="hover:bg-[#1f2460] transition-colors">
                {r.map((cell, j) => (
                  <td key={j} className={td} style={{ color: j === 0 ? '#a0a8d0' : '#e8e4ff' }}>{cell ?? '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 0 && (
        <div className="px-4 py-2 text-xs" style={{ color: '#6870a0', borderTop: '1px solid rgba(139,92,246,0.10)' }}>
          {rows.length} record{rows.length !== 1 ? 's' : ''} found
        </div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// ORDER REPORT
// ════════════════════════════════════════════════════════════════
function OrderReport() {
  const [f, setF] = useState({ delivery_company: '', status: '', district: '', payment_type: '', lead_source: '', item_name: '', date_type: 'created_at', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/orders', { params: {
        deliver: f.delivery_company, status: f.status, district: f.district,
        payment_type: f.payment_type, lead_source: f.lead_source, item_name: f.item_name,
        from_date: f.from, to_date: f.to, per_page: 200,
      }})
      setRows(r.data?.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const cols = ['#','Waybill','Order #','Customer','District','Phone','Item','COD Amt','Status','Deliver','Date']
  const tableRows = rows.map((r,i) => [i+1, r.waybill_number, r.order_number||r.id, r.customer_name, r.customer_district, r.customer_phone, r.product_name||r.item_name, r.cod_amount, r.status, r.deliver_name, r.created_at?.slice(0,10)])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'order_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Delivery Company</label><input value={f.delivery_company} onChange={e=>update('delivery_company',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Current Status</label><select value={f.status} onChange={e=>update('status',e.target.value)} className={inp}><option value="">All</option>{ORDER_STATUSES.map(s=><option key={s}>{s}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>District</label><select value={f.district} onChange={e=>update('district',e.target.value)} className={inp}><option value="">All</option>{SL_DISTRICTS.map(d=><option key={d}>{d}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Payment Type</label><select value={f.payment_type} onChange={e=>update('payment_type',e.target.value)} className={inp}><option value="">All</option>{PAYMENT_TYPES.map(p=><option key={p}>{p}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Lead Source</label><select value={f.lead_source} onChange={e=>update('lead_source',e.target.value)} className={inp}><option value="">All</option>{LEAD_SOURCES.map(l=><option key={l}>{l}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Item Name</label><input value={f.item_name} onChange={e=>update('item_name',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Date Type</label><select value={f.date_type} onChange={e=>update('date_type',e.target.value)} className={inp}><option value="created_at">Created Date</option><option value="updated_at">Updated Date</option></select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// INVENTORY REPORT
// ════════════════════════════════════════════════════════════════
function InventoryReport() {
  const [f, setF] = useState({ item_name: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/inventory', { params: { item_name: f.item_name, from_date: f.from, to_date: f.to } })
      setRows(r.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const cols = ['#','Item Name','Item Code','Selling Price','Actual Price','Quantity','Description','Created']
  const tableRows = rows.map((r,i) => [i+1, r.name, r.item_code, r.selling_price||r.price, r.actual_price, r.quantity, r.description, r.created_at?.slice(0,10)])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'inventory_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Item Name</label><input value={f.item_name} onChange={e=>update('item_name',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// DELIVERY REPORT
// ════════════════════════════════════════════════════════════════
function DeliveryReport() {
  const [f, setF] = useState({ delivery_company: '', status: '', district: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/delivery', { params: {
        deliver: f.delivery_company, status: f.status, district: f.district,
        from_date: f.from, to_date: f.to, per_page: 200,
      }})
      setRows(r.data?.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const cols = ['#','Waybill','Customer','District','Phone','Deliver','Status','COD Amt','Date']
  const tableRows = rows.map((r,i) => [i+1, r.waybill_number, r.customer_name, r.customer_district, r.customer_phone, r.deliver_name, r.status, r.cod_amount, r.created_at?.slice(0,10)])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'delivery_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Delivery Company</label><input value={f.delivery_company} onChange={e=>update('delivery_company',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Status</label><select value={f.status} onChange={e=>update('status',e.target.value)} className={inp}><option value="">All</option>{ORDER_STATUSES.map(s=><option key={s}>{s}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>District</label><select value={f.district} onChange={e=>update('district',e.target.value)} className={inp}><option value="">All</option>{SL_DISTRICTS.map(d=><option key={d}>{d}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// GRN REPORT
// ════════════════════════════════════════════════════════════════
function GrnReport() {
  const [f, setF] = useState({ item_name: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/grn', { params: { item_name: f.item_name, from_date: f.from, to_date: f.to } })
      setRows(r.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const cols = ['#','GRN Code','Item Name','GRN Date','Selling Value','Actual Value','Quantity','Description']
  const tableRows = rows.map((r,i) => [i+1, r.grn_code||`GRN-${r.id}`, r.product?.name||r.item_code, r.grn_date, r.selling_value, r.actual_value, r.quantity, r.description])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'grn_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Item Name</label><input value={f.item_name} onChange={e=>update('item_name',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>GRN From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>GRN To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// EXPENSES REPORT
// ════════════════════════════════════════════════════════════════
function ExpensesReport() {
  const [f, setF] = useState({ category: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/expenses', { params: { category: f.category, from_date: f.from, to_date: f.to } })
      setRows(r.data?.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const total = rows.reduce((s,r) => s + parseFloat(r.amount||0), 0)
  const cols = ['#','Category','Date','Amount','Description']
  const tableRows = rows.map((r,i) => [i+1, r.category, r.expense_date, r.amount, r.description])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'expenses_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Category</label><select value={f.category} onChange={e=>update('category',e.target.value)} className={inp}><option value="">All</option>{EXPENSE_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      {rows.length > 0 && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-bold px-3 py-1 rounded-full" style={{background:'rgba(239,68,68,0.15)',color:'#f87171'}}>
            Total Expenses: Rs {total.toLocaleString(undefined,{minimumFractionDigits:2})}
          </span>
        </div>
      )}
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// INCOME REPORT
// ════════════════════════════════════════════════════════════════
function IncomeReport() {
  const [f, setF] = useState({ delivery_company: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/income', { params: { deliver: f.delivery_company, from_date: f.from, to_date: f.to } })
      setRows(r.data?.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const total = rows.reduce((s,r) => s + parseFloat(r.amount||0), 0)
  const cols = ['#','Deliver Name','Date','Amount','Description']
  const tableRows = rows.map((r,i) => [i+1, r.deliver_name, r.payment_date, r.amount, r.description])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'income_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Delivery Company</label><input value={f.delivery_company} onChange={e=>update('delivery_company',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      {rows.length > 0 && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-bold px-3 py-1 rounded-full" style={{background:'rgba(16,185,129,0.15)',color:'#34d399'}}>
            Total General Payments: Rs {total.toLocaleString(undefined,{minimumFractionDigits:2})}
          </span>
        </div>
      )}
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// CUSTOMER REPORT
// ════════════════════════════════════════════════════════════════
function CustomerReport() {
  const [f, setF] = useState({ district: '', item_name: '', lead_source: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p => ({...p,[k]:v}))
  const search = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/customers', { params: {
        district: f.district, item_name: f.item_name, lead_source: f.lead_source,
        from_date: f.from, to_date: f.to, per_page: 200,
      }})
      setRows(r.data?.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const cols = ['#','Customer Name','Phone','Address','District','Orders','Lead Source','First Order']
  const tableRows = rows.map((r,i) => [i+1, r.customer_name, r.customer_phone, r.customer_address, r.customer_district, r.order_count||1, r.lead_source, r.created_at?.slice(0,10)])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={search}
        onExport={() => csvDownload(cols, tableRows, 'customer_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>District</label><select value={f.district} onChange={e=>update('district',e.target.value)} className={inp}><option value="">All</option>{SL_DISTRICTS.map(d=><option key={d}>{d}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Item Name</label><input value={f.item_name} onChange={e=>update('item_name',e.target.value)} placeholder="Any" className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Lead Source</label><select value={f.lead_source} onChange={e=>update('lead_source',e.target.value)} className={inp}><option value="">All</option>{LEAD_SOURCES.map(l=><option key={l}>{l}</option>)}</select></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// P&L REPORT
// ════════════════════════════════════════════════════════════════
function ProfitLossReport() {
  const [f, setF] = useState({ from: '', to: '' })
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const update = (k,v) => setF(p=>({...p,[k]:v}))
  const search = async () => {
    if (!f.from || !f.to) {
      toast.error('Please select From Date and To Date first.')
      return
    }

    setLoading(true)
    try { const r = await api.get('/seller/reports/profit-loss', { params: { from_date: f.from, to_date: f.to } }); setData(r.data) }
    catch { toast.error('Failed') } finally { setLoading(false) }
  }
  const row = (label, val, isNeg=false) => (
    <div key={label} className="flex justify-between items-center py-2 border-b" style={{borderColor:'rgba(139,92,246,0.10)'}}>
      <span className="text-sm" style={{color:'#a0a8d0'}}>{label}</span>
      <span className="text-sm font-bold" style={{color: isNeg ? '#f87171' : '#34d399'}}>
        Rs {parseFloat(val||0).toLocaleString(undefined,{minimumFractionDigits:2})}
      </span>
    </div>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl p-4" style={filterCard}>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 items-end">
          <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
          <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
          <div>
            <button onClick={search} disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded text-sm font-bold disabled:opacity-50"
              style={{background:'linear-gradient(135deg,#7c3aed,#4f46e5)',color:'#fff'}}>
              <Search size={13}/> GENERATE
            </button>
          </div>
        </div>
      </div>
      {loading && <div className="text-center py-8 text-xs" style={{color:'#6870a0'}}>Calculating...</div>}
      {data && !loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl p-5" style={filterCard}>
            <h3 className="text-sm font-bold mb-3" style={{color:'#34d399'}}>Income</h3>
            {row('Total COD Received', data.total_income)}
          </div>
          <div className="rounded-xl p-5" style={filterCard}>
            <h3 className="text-sm font-bold mb-3" style={{color:'#f87171'}}>Expenses</h3>
            {row('Operational Expenses', data.total_expenses, true)}
            {row('Marketing Expenses', data.marketing_expenses, true)}
            {row('Return Charges', data.return_charges, true)}
            {row('Returned Orders', (data.returned_count||0) + ' orders')}
          </div>
          <div className="rounded-xl p-5 md:col-span-2" style={{...filterCard, border:'2px solid rgba(139,92,246,0.35)'}}>
            <h3 className="text-sm font-bold mb-3" style={{color:'#e8e4ff'}}>Summary</h3>
            {row('Total Income', data.total_income)}
            {row('Total Expenses', (parseFloat(data.total_expenses||0)+parseFloat(data.marketing_expenses||0)+parseFloat(data.return_charges||0)).toFixed(2), true)}
            <div className="flex justify-between items-center py-3 mt-2" style={{borderTop:'2px solid rgba(139,92,246,0.25)'}}>
              <span className="text-base font-bold" style={{color:'#e8e4ff'}}>Net Profit / Loss</span>
              <span className="text-base font-bold" style={{color: parseFloat(data.gross_profit||0) >= 0 ? '#34d399' : '#f87171'}}>
                Rs {parseFloat(data.gross_profit||0).toLocaleString(undefined,{minimumFractionDigits:2})}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// ITEM P&L REPORT
// ════════════════════════════════════════════════════════════════
function ItemPLReport() {
  const [f, setF] = useState({ lead_source: '', product_id: '', from: '', to: '' })
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(false)
  const [products, setProducts] = useState([]); const [search, setSearch] = useState('')
  useState(() => { api.get('/seller/products').then(r => setProducts(r.data?.data || r.data || [])).catch(() => {}) }, [])
  const update = (k,v) => setF(p=>({...p,[k]:v}))
  const doSearch = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/seller/reports/item-profit-loss', { params: { lead_source: f.lead_source, product_id: f.product_id, from_date: f.from, to_date: f.to } })
      setRows(r.data || [])
    } catch { toast.error('Failed') } finally { setLoading(false) }
  }, [f])
  const filteredProducts = search ? products.filter(p => p.name?.toLowerCase().includes(search.toLowerCase())) : products
  const cols = ['#','Item','Delivered Orders','COD Revenue','Marketing Cost','Gross P&L']
  const tableRows = rows.map((r,i) => [i+1, r.name, r.delivered_count||0, r.total_revenue||0, r.marketing_cost||0, r.gross_profit||0])
  return (
    <div className="flex flex-col gap-4">
      <FilterRow loading={loading} onSearch={doSearch}
        onExport={() => csvDownload(cols, tableRows, 'item_pl_report.csv')}>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Marketing Cost (Lead Source)</label><select value={f.lead_source} onChange={e=>update('lead_source',e.target.value)} className={inp}><option value="">All</option>{LEAD_SOURCES.map(l=><option key={l}>{l}</option>)}</select></div>
        <div>
          <label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>Item Code</label>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." className={inp} style={{marginBottom:4}}/>
          <select value={f.product_id} onChange={e=>update('product_id',e.target.value)} className={inp}><option value="">All Items</option>{filteredProducts.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>From Date</label><input type="date" value={f.from} onChange={e=>update('from',e.target.value)} className={inp}/></div>
        <div><label className="block text-xs mb-1" style={{color:'#a0a8d0'}}>To Date</label><input type="date" value={f.to} onChange={e=>update('to',e.target.value)} className={inp}/></div>
      </FilterRow>
      <ResultTable cols={cols} rows={tableRows} loading={loading} />
    </div>
  )
}

// ════════════════════════════════════════════════════════════════
// MAIN Reports component
// ════════════════════════════════════════════════════════════════
export default function Reports() {
  const location = useLocation()
  const deriveTabKey = useCallback((pathname) => {
    const last = pathname.split('/').pop()
    return SUBCATEGORIES.some(s => s.key === last) ? last : 'orders'
  }, [])
  const [activeKey, setActiveKey] = useState(() => deriveTabKey(location.pathname))

  useEffect(() => {
    setActiveKey(deriveTabKey(location.pathname))
  }, [deriveTabKey, location.pathname])

  const currentKey = (() => {
    const last = location.pathname.split('/').pop()
    return SUBCATEGORIES.some(s => s.key === last) ? last : 'orders'
  })()

  const COMPONENTS = {
    orders:       <OrderReport />,
    inventory:    <InventoryReport />,
    delivery:     <DeliveryReport />,
    grn:          <GrnReport />,
    expenses:     <ExpensesReport />,
    income:       <IncomeReport />,
    customers:    <CustomerReport />,
    'profit-loss': <ProfitLossReport />,
    'item-pl':    <ItemPLReport />,
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4">
        {/* Sub-nav */}
        <div className="overflow-x-auto border-b" style={{ borderColor: 'rgba(139,92,246,0.15)' }}>
          <div className="flex gap-1 px-4 pt-4 min-w-max">
          {SUBCATEGORIES.map(s => (
            <button key={s.key} type="button" onClick={() => setActiveKey(s.key)}
              className="px-3 py-2 text-xs font-semibold rounded-t-lg whitespace-nowrap"
              style={(currentKey || activeKey) === s.key
                ? { background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: '#fff' }
                : { color: '#a0a8d0', background: 'rgba(139,92,246,0.08)' }}>
              {s.label}
            </button>
          ))}
          </div>
        </div>

        <div className="px-4 pb-6">
          {COMPONENTS[activeKey] || <OrderReport />}
        </div>
      </div>
    </DashboardLayout>
  )
}

