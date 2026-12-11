import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { TASK_STATUS, fmtDateTime, toInputDateTime } from '../utils/format';

const EMPTY = { title: '', description: '', assignedTo: '', company: '', dueDate: '', status: 'Pending' };

function TaskForm({ initial, companies, users, canAssign, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(initial ? { title: initial.title, description: initial.description || '', assignedTo: initial.assignedTo?._id || '', company: initial.company?._id || '', dueDate: toInputDateTime(initial.dueDate), status: initial.status } : EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = 'Enter a task title';
    if (!form.dueDate) errs.dueDate = 'Choose a due date';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    const payload = { title: form.title, description: form.description, company: form.company || null, dueDate: new Date(form.dueDate).toISOString(), status: form.status };
    if (canAssign && form.assignedTo) payload.assignedTo = form.assignedTo;
    try {
      if (initial) await api.put(`/tasks/${initial._id}`, payload);
      else await api.post('/tasks', payload);
      toast.success(initial ? 'Task updated' : 'Task created');
      onSaved();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Modal title={initial ? 'Edit task' : 'Create task'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <FormError message={error} />
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label">Title</label>
            <input className={`form-control ${errors.title ? 'is-invalid' : ''}`} value={form.title} onChange={set('title')} />
            {fieldErr(errors, 'title')}
          </div>
          <div className="col-12"><label className="form-label">Details</label><textarea className="form-control" rows="2" value={form.description} onChange={set('description')} /></div>
          <div className="col-md-6">
            <label className="form-label">Due date</label>
            <input type="datetime-local" className={`form-control ${errors.dueDate ? 'is-invalid' : ''}`} value={form.dueDate} onChange={set('dueDate')} />
            {fieldErr(errors, 'dueDate')}
          </div>
          <div className="col-md-6"><label className="form-label">Status</label><select className="form-select" value={form.status} onChange={set('status')}>{TASK_STATUS.filter((s) => s !== 'Overdue').map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="col-md-6"><label className="form-label">Company</label><select className="form-select" value={form.company} onChange={set('company')}><option value="">None</option>{companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
          {canAssign && (
            <div className="col-md-6"><label className="form-label">Assign to</label><select className="form-select" value={form.assignedTo} onChange={set('assignedTo')}><option value="">Me</option>{users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></div>
          )}
        </div>
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save task'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Tasks() {
  const { can } = useAuth();
  const toast = useToast();
  const canAssign = can('admin', 'sales_manager');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search);
  const { data, pagination, loading, error, reload } = useList('/tasks', { search: debounced, status, page, limit: 10 });

  useEffect(() => {
    api.get('/companies/options').then((r) => setCompanies(r.data.companies)).catch(() => {});
    if (canAssign) api.get('/users', { params: { all: true } }).then((r) => setUsers(r.data.data)).catch(() => {});
  }, [canAssign]);

  const update = async (task, body, msg) => {
    try { await api.put(`/tasks/${task._id}`, body); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const complete = async (task) => {
    try { await api.put(`/tasks/${task._id}/complete`); toast.success('Task completed'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/tasks/${deleting._id}`); toast.success('Task deleted'); setDeleting(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Tasks" subtitle="Follow-ups, calls and reminders.">
        <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} className="me-1" />Create task</button>
      </PageHeader>
      <div className="panel mb-3">
        <div className="d-flex flex-wrap gap-2 mb-2">
          {['', ...TASK_STATUS].map((s) => (
            <button key={s || 'all'} className={`btn btn-sm ${status === s ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => { setStatus(s); setPage(1); }}>{s || 'All'}</button>
          ))}
        </div>
        <input className="form-control" placeholder="Search by task title" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search tasks" />
      </div>
      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText="No tasks here. Create a task to plan your next follow-up." onRetry={reload} />
        {!loading && !error && data.length > 0 && (
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead><tr><th>Task</th><th>Company</th><th>Assigned to</th><th>Due</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.map((t) => (
                  <tr key={t._id} className={t.status === 'Overdue' ? 'table-danger' : ''}>
                    <td><span className={`fw-semibold ${t.status === 'Completed' ? 'text-decoration-line-through text-secondary' : ''}`}>{t.title}</span>{t.description && <><br /><small className="text-secondary">{t.description}</small></>}</td>
                    <td>{t.company ? <Link to={`/companies/${t.company._id}`} className="text-decoration-none">{t.company.name}</Link> : '-'}</td>
                    <td>{t.assignedTo?.name}</td>
                    <td className="text-nowrap">{fmtDateTime(t.dueDate)}</td>
                    <td style={{ minWidth: 130 }}>
                      {t.status === 'Completed' || t.status === 'Overdue' ? <StatusBadge value={t.status} /> : (
                        <select className="form-select form-select-sm" value={t.status} onChange={(e) => update(t, { status: e.target.value }, 'Task status updated')} aria-label={`Status of ${t.title}`}>
                          {['Pending', 'In Progress', 'Completed'].map((s) => <option key={s}>{s}</option>)}
                        </select>
                      )}
                    </td>
                    <td className="text-end text-nowrap">
                      {t.status !== 'Completed' && <button className="btn btn-sm btn-light text-success me-1" onClick={() => complete(t)} aria-label="Mark completed"><Check size={14} /></button>}
                      <button className="btn btn-sm btn-light me-1" onClick={() => setEditing(t)} aria-label="Edit task"><Pencil size={14} /></button>
                      <button className="btn btn-sm btn-light text-danger" onClick={() => setDeleting(t)} aria-label="Delete task"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onChange={setPage} />
      </div>
      {editing && <TaskForm initial={editing._id ? editing : null} companies={companies} users={users} canAssign={canAssign} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {deleting && <ConfirmModal title="Delete task" message={`Delete "${deleting.title}"?`} confirmLabel="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
    </>
  );
}
