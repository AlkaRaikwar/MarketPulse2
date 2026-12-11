import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Archive } from 'lucide-react';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import ListState from '../components/ListState';
import FormError, { fieldErr } from '../components/FormError';
import { IntentBadge, StatusBadge } from '../components/Badges';
import useDebounce from '../hooks/useDebounce';
import useList from '../hooks/useList';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COMPANY_SIZE, COMPANY_STATUS, compactInrSafe } from './companyHelpers';

const SORTS = {
  newest: { sortBy: 'createdAt', order: 'desc', label: 'Newest first' },
  intentDesc: { sortBy: 'intentScore', order: 'desc', label: 'Intent score: high to low' },
  intentAsc: { sortBy: 'intentScore', order: 'asc', label: 'Intent score: low to high' },
  revDesc: { sortBy: 'annualRevenue', order: 'desc', label: 'Revenue: high to low' },
  revAsc: { sortBy: 'annualRevenue', order: 'asc', label: 'Revenue: low to high' },
  name: { sortBy: 'name', order: 'asc', label: 'Name A-Z' },
};

const EMPTY = { name: '', website: '', industry: '', location: '', employeeCount: '', annualRevenue: '', size: '', status: 'Prospect', assignedTo: '' };

function CompanyForm({ initial, users, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(initial ? { ...EMPTY, ...initial, assignedTo: initial.assignedTo?._id || '' } : EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter the company name';
    if (!form.industry.trim()) errs.industry = 'Enter the industry';
    if (!form.location.trim()) errs.location = 'Enter the location';
    if (form.employeeCount !== '' && Number(form.employeeCount) < 0) errs.employeeCount = 'Cannot be negative';
    if (form.annualRevenue !== '' && Number(form.annualRevenue) < 0) errs.annualRevenue = 'Cannot be negative';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    const payload = { ...form, employeeCount: Number(form.employeeCount) || 0, annualRevenue: Number(form.annualRevenue) || 0 };
    if (!payload.size) delete payload.size;
    try {
      if (initial) await api.put(`/companies/${initial._id}`, payload);
      else await api.post('/companies', payload);
      toast.success(initial ? 'Company updated' : 'Company added');
      onSaved();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (k, label, type = 'text', props = {}) => (
    <div className="col-md-6">
      <label className="form-label">{label}</label>
      <input type={type} className={`form-control ${errors[k] ? 'is-invalid' : ''}`} value={form[k]} onChange={set(k)} {...props} />
      {fieldErr(errors, k)}
    </div>
  );

  return (
    <Modal title={initial ? 'Edit company' : 'Add company'} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate>
        <FormError message={error} />
        <div className="row g-3">
          {field('name', 'Company name')}
          {field('website', 'Website', 'text', { placeholder: 'https://example.com' })}
          {field('industry', 'Industry')}
          {field('location', 'Location (city or country)')}
          {field('employeeCount', 'Employee count', 'number', { min: 0 })}
          {field('annualRevenue', 'Annual revenue (INR)', 'number', { min: 0 })}
          <div className="col-md-4">
            <label className="form-label">Company size</label>
            <select className="form-select" value={form.size} onChange={set('size')}>
              <option value="">Auto (from employees)</option>
              {COMPANY_SIZE.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="col-md-4">
            <label className="form-label">Status</label>
            <select className="form-select" value={form.status} onChange={set('status')}>
              {COMPANY_STATUS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="col-md-4">
            <label className="form-label">Assigned to</label>
            <select className="form-select" value={form.assignedTo} onChange={set('assignedTo')}>
              <option value="">Unassigned</option>
              {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
            </select>
          </div>
        </div>
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save company'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Companies() {
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can('admin', 'sales_manager');
  const [filters, setFilters] = useState({ search: '', industry: '', location: '', size: '', status: '', sort: 'newest' });
  const [page, setPage] = useState(1);
  const [options, setOptions] = useState({ industries: [], locations: [] });
  const [users, setUsers] = useState([]);
  const [editing, setEditing] = useState(null); // null | {} (new) | company
  const [archiving, setArchiving] = useState(null);
  const [busy, setBusy] = useState(false);
  const debouncedSearch = useDebounce(filters.search);

  const { sort, search, ...rest } = filters;
  const params = { ...rest, search: debouncedSearch, sortBy: SORTS[sort].sortBy, order: SORTS[sort].order, page, limit: 10 };
  const { data, pagination, loading, error, reload } = useList('/companies', params);

  const loadOptions = () => api.get('/companies/options').then((r) => setOptions(r.data)).catch(() => {});
  useEffect(() => {
    loadOptions();
    if (canEdit) api.get('/users', { params: { all: true } }).then((r) => setUsers(r.data.data.filter((u) => ['sales_rep', 'sales_manager'].includes(u.role)))).catch(() => {});
  }, [canEdit]);

  const setFilter = (k) => (e) => { setFilters({ ...filters, [k]: e.target.value }); setPage(1); };

  const archive = async () => {
    setBusy(true);
    try {
      await api.delete(`/companies/${archiving._id}`);
      toast.success('Company archived');
      setArchiving(null);
      reload();
      loadOptions();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Companies" subtitle="Potential customer accounts and their buying intent.">
        {canEdit && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} className="me-1" />Add company</button>}
      </PageHeader>

      <div className="panel mb-3">
        <div className="row g-2">
          <div className="col-md-4"><input className="form-control" placeholder="Search by company name" value={filters.search} onChange={setFilter('search')} aria-label="Search companies" /></div>
          <div className="col-6 col-md-2"><select className="form-select" value={filters.industry} onChange={setFilter('industry')} aria-label="Industry"><option value="">All industries</option>{options.industries.map((i) => <option key={i}>{i}</option>)}</select></div>
          <div className="col-6 col-md-2"><select className="form-select" value={filters.location} onChange={setFilter('location')} aria-label="Location"><option value="">All locations</option>{options.locations.map((i) => <option key={i}>{i}</option>)}</select></div>
          <div className="col-6 col-md-2"><select className="form-select" value={filters.size} onChange={setFilter('size')} aria-label="Size"><option value="">Any size</option>{COMPANY_SIZE.map((i) => <option key={i}>{i}</option>)}</select></div>
          <div className="col-6 col-md-2"><select className="form-select" value={filters.status} onChange={setFilter('status')} aria-label="Status"><option value="">Any status</option>{COMPANY_STATUS.map((i) => <option key={i}>{i}</option>)}</select></div>
          <div className="col-md-4"><select className="form-select" value={filters.sort} onChange={setFilter('sort')} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        </div>
      </div>

      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText="No companies match these filters." onRetry={reload} />
        {!loading && !error && data.length > 0 && (
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead><tr><th>Company</th><th>Industry</th><th>Location</th><th>Size</th><th>Status</th><th>Intent</th><th>Revenue</th><th>Assigned to</th>{canEdit && <th />}</tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c._id}>
                    <td><Link to={`/companies/${c._id}`} className="fw-semibold text-decoration-none">{c.name}</Link></td>
                    <td>{c.industry}</td><td>{c.location}</td><td>{c.size}</td>
                    <td><StatusBadge value={c.status} /></td>
                    <td><IntentBadge score={c.intentScore} level={c.intentLevel} /></td>
                    <td>{compactInrSafe(c.annualRevenue)}</td>
                    <td>{c.assignedTo?.name || <span className="text-secondary">Unassigned</span>}</td>
                    {canEdit && (
                      <td className="text-end text-nowrap">
                        <button className="btn btn-sm btn-light me-1" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil size={14} /></button>
                        <button className="btn btn-sm btn-light text-danger" onClick={() => setArchiving(c)} aria-label={`Archive ${c.name}`}><Archive size={14} /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onChange={setPage} />
      </div>

      {editing && <CompanyForm initial={editing._id ? editing : null} users={users} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); loadOptions(); }} />}
      {archiving && <ConfirmModal title="Archive company" message={`Archive ${archiving.name}? It will be hidden from lists, but its history is kept.`} confirmLabel="Archive" busy={busy} onConfirm={archive} onClose={() => setArchiving(null)} />}
    </>
  );
}
