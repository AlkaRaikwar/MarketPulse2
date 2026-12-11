import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import ListState from '../components/ListState';
import FormError, { fieldErr } from '../components/FormError';
import { StatusBadge } from '../components/Badges';
import useDebounce from '../hooks/useDebounce';
import useList from '../hooks/useList';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LEAD_STATUS, fmtDate, fmtDateTime, inr, toInputDateTime } from '../utils/format';

const EMPTY = { title: '', company: '', contact: '', assignedTo: '', status: 'New', value: '', followUpDate: '' };

function LeadForm({ initial, companies, users, canAssign, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(
    initial
      ? { title: initial.title, company: initial.company?._id || '', contact: initial.contact?._id || '', assignedTo: initial.assignedTo?._id || '', status: initial.status, value: initial.value ?? '', followUpDate: toInputDateTime(initial.followUpDate) }
      : EMPTY
  );
  const [contacts, setContacts] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (!form.company) { setContacts([]); return; }
    api.get('/contacts', { params: { company: form.company, limit: 100 } }).then((r) => setContacts(r.data.data)).catch(() => setContacts([]));
  }, [form.company]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = 'Enter a lead title';
    if (!form.company) errs.company = 'Select a company';
    if (form.value !== '' && Number(form.value) < 0) errs.value = 'Cannot be negative';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    const payload = {
      title: form.title, company: form.company, contact: form.contact || null, status: form.status,
      value: Number(form.value) || 0, followUpDate: form.followUpDate ? new Date(form.followUpDate).toISOString() : null,
    };
    if (canAssign) payload.assignedTo = form.assignedTo || null;
    try {
      if (initial) await api.put(`/leads/${initial._id}`, payload);
      else await api.post('/leads', payload);
      toast.success(initial ? 'Lead updated' : 'Lead created');
      onSaved();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Modal title={initial ? 'Edit lead' : 'Create lead'} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate>
        <FormError message={error} />
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label">Lead title</label>
            <input className={`form-control ${errors.title ? 'is-invalid' : ''}`} value={form.title} onChange={set('title')} />
            {fieldErr(errors, 'title')}
          </div>
          <div className="col-md-6">
            <label className="form-label">Company</label>
            <select className={`form-select ${errors.company ? 'is-invalid' : ''}`} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value, contact: '' })} disabled={!!initial}>
              <option value="">Select a company</option>
              {companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {fieldErr(errors, 'company')}
          </div>
          <div className="col-md-6">
            <label className="form-label">Contact</label>
            <select className="form-select" value={form.contact} onChange={set('contact')} disabled={!form.company}>
              <option value="">No contact</option>
              {contacts.map((c) => <option key={c._id} value={c._id}>{c.firstName} {c.lastName}</option>)}
            </select>
          </div>
          {canAssign && (
            <div className="col-md-6">
              <label className="form-label">Assigned to</label>
              <select className="form-select" value={form.assignedTo} onChange={set('assignedTo')}>
                <option value="">Unassigned</option>
                {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
              </select>
            </div>
          )}
          <div className="col-md-6">
            <label className="form-label">Status</label>
            <select className="form-select" value={form.status} onChange={set('status')}>{LEAD_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="col-md-6">
            <label className="form-label">Estimated value (INR)</label>
            <input type="number" min="0" className={`form-control ${errors.value ? 'is-invalid' : ''}`} value={form.value} onChange={set('value')} />
            {fieldErr(errors, 'value')}
          </div>
          <div className="col-md-6">
            <label className="form-label">Follow-up date</label>
            <input type="datetime-local" className="form-control" value={form.followUpDate} onChange={set('followUpDate')} />
            <div className="form-text">A follow-up task is created automatically.</div>
          </div>
        </div>
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save lead'}</button>
        </div>
      </form>
    </Modal>
  );
}

function NotesModal({ lead, onClose }) {
  const toast = useToast();
  const [notes, setNotes] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get(`/leads/${lead._id}`).then((r) => setNotes(r.data.data.notes)).catch((e) => toast.error(errMsg(e))); }, [lead._id]); // eslint-disable-line

  const add = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try { const r = await api.post(`/leads/${lead._id}/notes`, { text }); setNotes(r.data.data); setText(''); toast.success('Note added'); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Modal title={`Notes: ${lead.title}`} onClose={onClose}>
      <form onSubmit={add} className="mb-3">
        <textarea className="form-control mb-2" rows="2" placeholder="Record a call, meeting or interaction" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>Add note</button>
      </form>
      {notes === null ? <p className="text-secondary">Loading notes...</p> : notes.length === 0 ? <p className="text-secondary mb-0">No notes yet.</p> : (
        <ul className="list-unstyled mb-0">
          {[...notes].reverse().map((n) => (
            <li key={n._id} className="border-bottom py-2"><div>{n.text}</div><small className="text-secondary">{n.author?.name || 'System'} - {fmtDateTime(n.createdAt)}</small></li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function Leads() {
  const { user, can } = useAuth();
  const toast = useToast();
  const canAssign = can('admin', 'sales_manager');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]);
  const [editing, setEditing] = useState(null);
  const [notesFor, setNotesFor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search);
  const { data, pagination, loading, error, reload } = useList('/leads', { search: debounced, status, page, limit: 10 });

  useEffect(() => {
    api.get('/companies/options').then((r) => setCompanies(r.data.companies)).catch(() => {});
    if (canAssign) api.get('/users', { params: { all: true } }).then((r) => setUsers(r.data.data.filter((u) => ['sales_rep', 'sales_manager'].includes(u.role)))).catch(() => {});
  }, [canAssign]);

  const changeStatus = async (lead, newStatus) => {
    try { await api.put(`/leads/${lead._id}`, { status: newStatus }); toast.success(`Lead moved to ${newStatus}`); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/leads/${deleting._id}`); toast.success('Lead deleted'); setDeleting(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Leads" subtitle={user.role === 'sales_rep' ? 'Leads assigned to you.' : 'Sales opportunities across your team.'}>
        <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} className="me-1" />Create lead</button>
      </PageHeader>
      <div className="panel mb-3">
        <div className="row g-2">
          <div className="col-md-6"><input className="form-control" placeholder="Search by lead title" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search leads" /></div>
          <div className="col-md-3"><select className="form-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">All statuses</option>{LEAD_STATUS.map((s) => <option key={s}>{s}</option>)}</select></div>
        </div>
      </div>
      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText="No leads yet. Create a lead or wait for a website enquiry." onRetry={reload} />
        {!loading && !error && data.length > 0 && (
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead><tr><th>Lead</th><th>Company</th><th>Contact</th><th>Status</th><th>Value</th><th>Assigned to</th><th>Follow-up</th><th /></tr></thead>
              <tbody>
                {data.map((l) => (
                  <tr key={l._id}>
                    <td className="fw-semibold">{l.title}{l.source === 'Website' && <span className="badge text-bg-light ms-2">Website</span>}</td>
                    <td>{l.company ? <Link to={`/companies/${l.company._id}`} className="text-decoration-none">{l.company.name}</Link> : '-'}</td>
                    <td>{l.contact ? `${l.contact.firstName} ${l.contact.lastName}` : '-'}</td>
                    <td style={{ minWidth: 140 }}>
                      <select className="form-select form-select-sm" value={l.status} onChange={(e) => changeStatus(l, e.target.value)} aria-label={`Status of ${l.title}`}>
                        {LEAD_STATUS.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td>{inr(l.value)}</td>
                    <td>{l.assignedTo?.name || <span className="text-secondary">Unassigned</span>}</td>
                    <td>{fmtDate(l.followUpDate)}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-light me-1" onClick={() => setNotesFor(l)} aria-label="Notes"><NotebookPen size={14} /></button>
                      <button className="btn btn-sm btn-light me-1" onClick={() => setEditing(l)} aria-label="Edit lead"><Pencil size={14} /></button>
                      {canAssign && <button className="btn btn-sm btn-light text-danger" onClick={() => setDeleting(l)} aria-label="Delete lead"><Trash2 size={14} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onChange={setPage} />
      </div>
      {editing && <LeadForm initial={editing._id ? editing : null} companies={companies} users={users} canAssign={canAssign} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {notesFor && <NotesModal lead={notesFor} onClose={() => setNotesFor(null)} />}
      {deleting && <ConfirmModal title="Delete lead" message={`Delete "${deleting.title}"? This cannot be undone.`} confirmLabel="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
    </>
  );
}
