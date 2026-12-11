import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import ListState from '../components/ListState';
import FormError, { fieldErr } from '../components/FormError';
import useDebounce from '../hooks/useDebounce';
import useList from '../hooks/useList';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_LABELS, fmtDate } from '../utils/format';

const EMPTY = { name: '', email: '', password: '', role: 'sales_rep', isActive: true };

function UserForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(initial ? { ...EMPTY, ...initial, password: '' } : EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter a name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address';
    if (!initial && form.password.length < 6) errs.password = 'Use at least 6 characters';
    if (initial && form.password && form.password.length < 6) errs.password = 'Use at least 6 characters or leave blank';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    const payload = { name: form.name, email: form.email, role: form.role, isActive: form.isActive };
    if (form.password) payload.password = form.password;
    try {
      if (initial) await api.put(`/users/${initial._id}`, payload);
      else await api.post('/users', payload);
      toast.success(initial ? 'User updated' : 'User created');
      onSaved();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Modal title={initial ? 'Edit user' : 'Create user'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <FormError message={error} />
        <div className="mb-3"><label className="form-label">Name</label><input className={`form-control ${errors.name ? 'is-invalid' : ''}`} value={form.name} onChange={set('name')} />{fieldErr(errors, 'name')}</div>
        <div className="mb-3"><label className="form-label">Email</label><input type="email" className={`form-control ${errors.email ? 'is-invalid' : ''}`} value={form.email} onChange={set('email')} />{fieldErr(errors, 'email')}</div>
        <div className="mb-3"><label className="form-label">{initial ? 'New password (optional)' : 'Password'}</label><input type="password" className={`form-control ${errors.password ? 'is-invalid' : ''}`} value={form.password} onChange={set('password')} autoComplete="new-password" />{fieldErr(errors, 'password')}</div>
        <div className="mb-3"><label className="form-label">Role</label><select className="form-select" value={form.role} onChange={set('role')}>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        {initial && (
          <div className="form-check form-switch mb-3"><input className="form-check-input" type="checkbox" id="active" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /><label className="form-check-label" htmlFor="active">Account is active</label></div>
        )}
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save user'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function UserManagement() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search);
  const { data, pagination, loading, error, reload } = useList('/users', { search: debounced, role, page, limit: 10 });

  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/users/${deleting._id}`); toast.success('User deleted'); setDeleting(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="User management" subtitle="Create accounts and assign roles.">
        <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} className="me-1" />Create user</button>
      </PageHeader>
      <div className="panel mb-3">
        <div className="row g-2">
          <div className="col-md-6"><input className="form-control" placeholder="Search by name or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search users" /></div>
          <div className="col-md-3"><select className="form-select" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Role"><option value="">All roles</option>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        </div>
      </div>
      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText="No users found." onRetry={reload} />
        {!loading && !error && data.length > 0 && (
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th /></tr></thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u._id}>
                    <td className="fw-semibold">{u.name}{u._id === me._id && <span className="badge text-bg-light ms-2">You</span>}</td>
                    <td>{u.email}</td><td>{ROLE_LABELS[u.role]}</td>
                    <td>{u.isActive ? <span className="badge text-bg-success">Active</span> : <span className="badge text-bg-secondary">Inactive</span>}</td>
                    <td>{fmtDate(u.createdAt)}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-light me-1" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`}><Pencil size={14} /></button>
                      <button className="btn btn-sm btn-light text-danger" disabled={u._id === me._id} onClick={() => setDeleting(u)} aria-label={`Delete ${u.name}`}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onChange={setPage} />
      </div>
      {editing && <UserForm initial={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {deleting && <ConfirmModal title="Delete user" message={`Delete ${deleting.name}? Their assigned records will become unassigned in lists.`} confirmLabel="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
    </>
  );
}
