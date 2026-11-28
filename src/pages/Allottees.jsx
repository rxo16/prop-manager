import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { format } from 'date-fns'

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h3 className="modal-title">{title}</h3><button className="modal-close" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  )
}

export default function Allottees() {
  const [allottees, setAllottees]     = useState([])
  const [units, setUnits]             = useState([])
  const [loading, setLoading]         = useState(true)
  const [showModal, setShowModal]     = useState(false)
  const [showMoveOut, setShowMoveOut] = useState(false)
  const [editing, setEditing]         = useState(null)
  const [saving, setSaving]           = useState(false)
  const [error, setError]             = useState('')
  const [filterActive, setFilterActive] = useState(true)
  const [moveOutDate, setMoveOutDate] = useState('')
  const blank = { unit_id:'',full_name:'',phone:'',email:'',move_in_date:'',security_deposit:'',notes:'' }
  const [form, setForm] = useState(blank)

  async function load() {
    const [{ data:a },{ data:u }] = await Promise.all([
      supabase.from('allottees').select('*,units(unit_number,properties(name))').order('full_name'),
      supabase.from('units').select('id,unit_number,properties(name)').order('unit_number'),
    ])
    setAllottees(a||[]); setUnits(u||[]); setLoading(false)
  }
  useEffect(() => { load() },[])

  const filtered = filterActive ? allottees.filter(a => !a.move_out_date) : allottees
  function openAdd()  { setEditing(null); setForm(blank); setError(''); setShowModal(true) }
  function openEdit(a){ setEditing(a); setForm({unit_id:a.unit_id,full_name:a.full_name,phone:a.phone||'',email:a.email||'',move_in_date:a.move_in_date,security_deposit:a.security_deposit||'',notes:a.notes||''}); setError(''); setShowModal(true) }
  function openMoveOut(a){ setEditing(a); setMoveOutDate(''); setError(''); setShowMoveOut(true) }

  async function handleSave() {
    if (!form.unit_id||!form.full_name.trim()||!form.move_in_date) { setError('Unit, name and move-in date are required'); return }
    setSaving(true); setError('')
    const payload = {...form,security_deposit:parseFloat(form.security_deposit)||0}
    const { error } = editing ? await supabase.from('allottees').update(payload).eq('id',editing.id) : await supabase.from('allottees').insert(payload)
    if (error) { setError(error.message); setSaving(false); return }
    await load(); setSaving(false); setShowModal(false)
  }
  async function handleMoveOut() {
    if (!moveOutDate) { setError('Move-out date is required'); return }
    setSaving(true)
    const { error } = await supabase.from('allottees').update({move_out_date:moveOutDate}).eq('id',editing.id)
    if (error) { setError(error.message); setSaving(false); return }
    await load(); setSaving(false); setShowMoveOut(false)
  }
  const f = k => e => setForm(p => ({...p,[k]:e.target.value}))
  const fmt = n => '₹'+Number(n||0).toLocaleString('en-IN')
  const fmtDate = d => d ? format(new Date(d),'dd MMM yyyy') : '—'

  return (
    <div className="page-content">
      <div className="page-header-row">
        <div className="page-header"><h1>Allottees</h1><p>{filtered.length} {filterActive?'active':'total'}</p></div>
        <div style={{ display:'flex',gap:8 }}>
          <button className={`btn btn-sm ${filterActive?'btn-primary':'btn-secondary'}`} onClick={() => setFilterActive(!filterActive)}>
            {filterActive?'All':'Active'}
          </button>
          <button className="btn btn-primary" onClick={openAdd}>＋ Add</button>
        </div>
      </div>

      {loading ? <div className="loader"><div className="spinner"/></div>
      : filtered.length===0 ? (
        <div className="empty-state"><div className="empty-icon">👤</div><p>No allottees found.</p><button className="btn btn-primary" onClick={openAdd}>＋ Add Allottee</button></div>
      ) : (
        <>
          {/* Mobile */}
          <div className="mobile-list">
            {filtered.map(a => (
              <div key={a.id} className="list-card">
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--text)' }}>{a.full_name}</div>
                    <div style={{ color:'var(--text2)',fontSize:12 }}>Unit {a.units?.unit_number} · {a.units?.properties?.name}</div>
                  </div>
                  {a.move_out_date ? <span className="badge badge-yellow">Exited</span> : <span className="badge badge-green">Active</span>}
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:10 }}>
                  <div><div className="list-card-label">Move In</div><div className="list-card-value">{fmtDate(a.move_in_date)}</div></div>
                  <div><div className="list-card-label">Phone</div><div className="list-card-value">{a.phone||'—'}</div></div>
                </div>
                <div style={{ display:'flex',gap:8,marginTop:12 }}>
                  <button className="btn btn-secondary btn-sm" style={{ flex:1 }} onClick={() => openEdit(a)}>Edit</button>
                  {!a.move_out_date && <button className="btn btn-danger btn-sm" style={{ flex:1 }} onClick={() => openMoveOut(a)}>Move Out</button>}
                </div>
              </div>
            ))}
          </div>
          {/* Desktop */}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Unit</th><th>Phone</th><th>Move In</th><th>Move Out</th><th>Deposit</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.map(a => (
                  <tr key={a.id}>
                    <td><div style={{ fontWeight:600,color:'var(--text)' }}>{a.full_name}</div><div style={{ fontSize:12,color:'var(--text3)' }}>{a.email}</div></td>
                    <td><div style={{ fontWeight:600 }}>{a.units?.unit_number}</div><div style={{ fontSize:12,color:'var(--text3)' }}>{a.units?.properties?.name}</div></td>
                    <td>{a.phone||'—'}</td>
                    <td>{fmtDate(a.move_in_date)}</td>
                    <td style={{ color:a.move_out_date?'var(--yellow)':'var(--text3)' }}>{fmtDate(a.move_out_date)}</td>
                    <td>{fmt(a.security_deposit)}</td>
                    <td>{a.move_out_date?<span className="badge badge-yellow">Exited</span>:<span className="badge badge-green">Active</span>}</td>
                    <td><div style={{ display:'flex',gap:6 }}><button className="btn btn-secondary btn-sm" onClick={() => openEdit(a)}>Edit</button>{!a.move_out_date&&<button className="btn btn-danger btn-sm" onClick={() => openMoveOut(a)}>Move Out</button>}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showModal && (
        <Modal title={editing?'Edit Allottee':'Add Allottee'} onClose={() => setShowModal(false)}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-group"><label className="form-label">Unit *</label>
            <select className="form-input form-select" value={form.unit_id} onChange={f('unit_id')}>
              <option value="">Select unit…</option>
              {units.map(u => <option key={u.id} value={u.id}>{u.unit_number} — {u.properties?.name}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Full Name *</label><input className="form-input" value={form.full_name} onChange={f('full_name')} placeholder="Tenant's full name" autoFocus /></div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Phone</label><input className="form-input" value={form.phone} onChange={f('phone')} placeholder="9876543210" /></div>
            <div className="form-group"><label className="form-label">Email</label><input className="form-input" type="email" value={form.email} onChange={f('email')} placeholder="tenant@email.com" /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Move-In Date *</label><input className="form-input" type="date" value={form.move_in_date} onChange={f('move_in_date')} /></div>
            <div className="form-group"><label className="form-label">Security Deposit (₹)</label><input className="form-input" type="number" value={form.security_deposit} onChange={f('security_deposit')} placeholder="50000" /></div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving?'Saving…':editing?'Save Changes':'Add Allottee'}</button>
          </div>
        </Modal>
      )}

      {showMoveOut && (
        <Modal title={`Move Out — ${editing?.full_name}`} onClose={() => setShowMoveOut(false)}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info" style={{ marginBottom:16 }}>⚠ Next Month Rollover will prorate the final bill by days.</div>
          <div className="form-group"><label className="form-label">Move-Out Date *</label><input className="form-input" type="date" value={moveOutDate} onChange={e => setMoveOutDate(e.target.value)} autoFocus /></div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setShowMoveOut(false)}>Cancel</button>
            <button className="btn btn-danger" onClick={handleMoveOut} disabled={saving}>{saving?'Saving…':'Confirm Move-Out'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
