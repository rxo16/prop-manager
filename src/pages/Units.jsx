import { PageHeader } from '../components/Workspace'
import { Alert, LoadingIndicator } from '../components/Feedback'
import Modal from '../components/Modal'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Units() {
  const [units, setUnits]         = useState([])
  const [properties, setProperties] = useState([])
  const [filterProp, setFilterProp] = useState('all')
  const [loading, setLoading]     = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing]     = useState(null)
  const [saving, setSaving]       = useState(false)
  const [error, setError]         = useState('')
  const blank = { property_id:'',unit_number:'',floor:'',type:'',monthly_rent:'',maintenance:'',meter_number:'',notes:'' }
  const [form, setForm] = useState(blank)

  async function load() {
    const [{ data:u },{ data:p }] = await Promise.all([
      supabase.from('units').select('*,properties(name)').order('unit_number'),
      supabase.from('properties').select('id,name').order('name'),
    ])
    setUnits(u||[]); setProperties(p||[]); setLoading(false)
  }
  useEffect(() => { load() },[])

  const filtered = filterProp==='all' ? units : units.filter(u => u.property_id===filterProp)
  function openAdd()  { setEditing(null); setForm({...blank,property_id:filterProp==='all'?'':filterProp}); setError(''); setShowModal(true) }
  function openEdit(u){ setEditing(u); setForm({property_id:u.property_id,unit_number:u.unit_number,floor:u.floor||'',type:u.type||'',monthly_rent:u.monthly_rent,maintenance:u.maintenance,meter_number:u.meter_number||'',notes:u.notes||''}); setError(''); setShowModal(true) }

  async function handleSave() {
    if (!form.property_id) { setError('Select a property'); return }
    if (!form.unit_number.trim()) { setError('Unit number is required'); return }
    setSaving(true); setError('')
    const payload = {...form,monthly_rent:parseFloat(form.monthly_rent)||0,maintenance:parseFloat(form.maintenance)||0}
    const { error } = editing ? await supabase.from('units').update(payload).eq('id',editing.id) : await supabase.from('units').insert(payload)
    if (error) { setError(error.message); setSaving(false); return }
    await load(); setSaving(false); setShowModal(false)
  }
  async function handleDelete(id) { if (!confirm('Delete this unit?')) return; await supabase.from('units').delete().eq('id',id); await load() }
  const f = k => e => setForm(p => ({...p,[k]:e.target.value}))
  const fmt = n => '₹'+Number(n||0).toLocaleString('en-IN')

  return (
    <div className="page-content">
      <PageHeader title="Units" description={loading ? 'Manage units across your properties' : `${filtered.length} ${filtered.length === 1 ? 'unit' : 'units'} shown`}>
        <button className="btn btn-primary" onClick={openAdd}><span className="icon icon-add" aria-hidden="true" />Add Unit</button>
      </PageHeader>

      <div className="workspace-toolbar">
        <label>Property
          <select className="form-input form-select" value={filterProp} onChange={e => setFilterProp(e.target.value)}>
            <option value="all">All Properties</option>
            {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>

      {loading ? <LoadingIndicator />
      : filtered.length===0 ? (
        <div className="empty-state"><div className="empty-icon">🚪</div><p>No units found.</p><button className="btn btn-primary" onClick={openAdd}><span className="icon icon-add" aria-hidden="true" />Add Unit</button></div>
      ) : (
        <>
          {/* Mobile */}
          <div className="mobile-list">
            {filtered.map(u => (
              <div key={u.id} className="list-card">
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--text)' }}>Unit {u.unit_number}</div>
                    <div style={{ color:'var(--text2)',fontSize:12 }}>{u.properties?.name} · Floor {u.floor||'—'}</div>
                  </div>
                  <div style={{ display:'flex',gap:6 }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(u)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(u.id)}>Del</button>
                  </div>
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,marginTop:12 }}>
                  {[['Type',u.type||'—'],['Rent',fmt(u.monthly_rent)],['Maint.',fmt(u.maintenance)]].map(([l,v]) => (
                    <div key={l}><div className="list-card-label">{l}</div><div className="list-card-value">{v}</div></div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {/* Desktop */}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Unit No.</th><th>Property</th><th>Floor</th><th>Type</th><th>Rent</th><th>Maintenance</th><th>Meter</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u.id}>
                    <td style={{ fontWeight:600,color:'var(--text)' }}>{u.unit_number}</td>
                    <td>{u.properties?.name}</td>
                    <td>{u.floor||'—'}</td>
                    <td>{u.type?<span className="badge badge-blue">{u.type}</span>:'—'}</td>
                    <td style={{ color:'var(--green)' }}>{fmt(u.monthly_rent)}</td>
                    <td>{fmt(u.maintenance)}</td>
                    <td style={{ fontFamily:'monospace',fontSize:12,color:'var(--text3)' }}>{u.meter_number||'—'}</td>
                    <td><div style={{ display:'flex',gap:6 }}><button className="btn btn-secondary btn-sm" onClick={() => openEdit(u)}>Edit</button><button className="btn btn-danger btn-sm" onClick={() => handleDelete(u.id)}>Del</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showModal && (
        <Modal title={editing?'Edit Unit':'Add Unit'} onClose={() => setShowModal(false)}>
          {error && <Alert variant="error">{error}</Alert>}
          <div className="form-group"><label className="form-label">Property *</label>
            <select className="form-input form-select" value={form.property_id} onChange={f('property_id')}>
              <option value="">Select property…</option>
              {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Unit Number *</label><input className="form-input" value={form.unit_number} onChange={f('unit_number')} placeholder="101" /></div>
            <div className="form-group"><label className="form-label">Floor</label><input className="form-input" value={form.floor} onChange={f('floor')} placeholder="1" /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Type</label>
              <select className="form-input form-select" value={form.type} onChange={f('type')}>
                <option value="">Select…</option>
                <option>1BHK</option><option>2BHK</option><option>3BHK</option><option>Studio</option><option>Shop</option><option>Office</option>
              </select>
            </div>
            <div className="form-group"><label className="form-label">Meter No.</label><input className="form-input" value={form.meter_number} onChange={f('meter_number')} placeholder="MTR001" /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Monthly Rent (₹)</label><input className="form-input" type="number" value={form.monthly_rent} onChange={f('monthly_rent')} placeholder="12000" /></div>
            <div className="form-group"><label className="form-label">Maintenance (₹)</label><input className="form-input" type="number" value={form.maintenance} onChange={f('maintenance')} placeholder="800" /></div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving?'Saving…':editing?'Save Changes':'Add Unit'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
