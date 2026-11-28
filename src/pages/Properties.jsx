import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function Properties() {
  const { user } = useAuth()
  const [properties, setProperties] = useState([])
  const [loading, setLoading]  = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing]  = useState(null)
  const [saving, setSaving]    = useState(false)
  const [error, setError]      = useState('')
  const blank = { name:'',address:'',city:'',state:'',pin_code:'',notes:'' }
  const [form, setForm] = useState(blank)

  async function load() {
    const { data } = await supabase.from('properties').select('*').order('name')
    setProperties(data||[]); setLoading(false)
  }
  useEffect(() => { load() }, [])

  function openAdd()  { setEditing(null); setForm(blank); setError(''); setShowModal(true) }
  function openEdit(p){ setEditing(p); setForm({name:p.name,address:p.address||'',city:p.city||'',state:p.state||'',pin_code:p.pin_code||'',notes:p.notes||''}); setError(''); setShowModal(true) }

  async function handleSave() {
    if (!form.name.trim()) { setError('Property name is required'); return }
    setSaving(true); setError('')
    const { error } = editing
      ? await supabase.from('properties').update(form).eq('id',editing.id)
      : await supabase.from('properties').insert({...form,owner_id:user.id})
    if (error) { setError(error.message); setSaving(false); return }
    await load(); setSaving(false); setShowModal(false)
  }

  async function handleDelete(id) {
    if (!confirm('Delete this property?')) return
    await supabase.from('properties').delete().eq('id',id); await load()
  }

  const f = k => e => setForm(p => ({...p,[k]:e.target.value}))

  return (
    <div className="page-content">
      <div className="page-header-row">
        <div className="page-header">
          <h1>Properties</h1>
          <p>{properties.length} propert{properties.length!==1?'ies':'y'}</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>＋ Add Property</button>
      </div>

      {loading ? <div className="loader"><div className="spinner"/></div>
      : properties.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏢</div>
          <p>No properties yet.</p>
          <button className="btn btn-primary" onClick={openAdd}>＋ Add Property</button>
        </div>
      ) : (
        <div style={{ display:'grid',gap:10 }}>
          {properties.map(p => (
            <div key={p.id} className="list-card">
              <div className="list-card-row">
                <div style={{ display:'flex',gap:12,alignItems:'center',flex:1 }}>
                  <div style={{ width:42,height:42,borderRadius:12,background:'var(--accent-light)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:20,flexShrink:0 }}>🏢</div>
                  <div style={{ flex:1,minWidth:0 }}>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--text)' }}>{p.name}</div>
                    <div style={{ color:'var(--text2)',fontSize:12,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis' }}>
                      {[p.address,p.city,p.state,p.pin_code].filter(Boolean).join(', ')}
                    </div>
                  </div>
                </div>
                <div style={{ display:'flex',gap:6,flexShrink:0 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(p)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>Del</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <Modal title={editing?'Edit Property':'Add Property'} onClose={() => setShowModal(false)}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-group">
            <label className="form-label">Property Name *</label>
            <input className="form-input" value={form.name} onChange={f('name')} placeholder="e.g. Sunrise Residency" autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Address</label>
            <input className="form-input" value={form.address} onChange={f('address')} placeholder="Street address" />
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">City</label><input className="form-input" value={form.city} onChange={f('city')} placeholder="Gurugram" /></div>
            <div className="form-group"><label className="form-label">State</label><input className="form-input" value={form.state} onChange={f('state')} placeholder="Haryana" /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">PIN Code</label><input className="form-input" value={form.pin_code} onChange={f('pin_code')} placeholder="122001" /></div>
            <div className="form-group"><label className="form-label">Notes</label><input className="form-input" value={form.notes} onChange={f('notes')} placeholder="Optional" /></div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving?'Saving…':editing?'Save Changes':'Add Property'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
