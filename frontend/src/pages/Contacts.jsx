import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { useToast } from '../context/ToastContext';

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', designation: '', company: '' };

function ContactForm({ initial, companies, defaultCompany, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(initial ? { ...EMPTY, ...initial, company: initial.company?._id || initial.company } : { ...EMPTY, company: defaultCompany || '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.company) errs.company = 'Select a company';
    if (!form.firstName.trim()) errs.firstName = 'Enter the first name';
    if (!form.lastName.trim()) errs.lastName = 'Enter the last name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      const { firstName, lastName, email, phone, designation, company } = form;
      const payload = { firstName, lastName, email, phone, designation, company };
      if (initial) await api.put(`/contacts/${initial._id}`, payload);
      else await api.post('/contacts', payload);
      toast.success(initial ? 'Contact updated' : 'Contact added');
      onSaved();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  const input = (k, label, type = 'text') => (
    <div className="col-md-6">
      <label className="form-label">{label}</label>
      <input type={type} className={`form-control ${errors[k] ? 'is-invalid' : ''}`} value={form[k]} onChange={set(k)} />
      {fieldErr(errors, k)}
    </div>
  );

  return (
    <Modal title={initial ? 'Edit contact' : 'Add contact'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <FormError message={error} />
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label">Company</label>
            <select className={`form-select ${errors.company ? 'is-invalid' : ''}`} value={form.company} onChange={set('company')}>
              <option value="">Select a company</option>
              {companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {fieldErr(errors, 'company')}
          </div>
          {input('firstName', 'First name')}{input('lastName', 'Last name')}
          {input('email', 'Email', 'email')}{input('phone', 'Phone')}
          <div className="col-12"><label className="form-label">Designation</label><input className="form-control" value={form.designation} onChange={set('designation')} placeholder="e.g. Marketing Manager" /></div>
        </div>
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save contact'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Contacts() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [company, setCompany] = useState('');
  const [page, setPage] = useState(1);
  const [companies, setCompanies] = useState([]);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search);
  const { data, pagination, loading, error, reload } = useList('/contacts', { search: debounced, company, page, limit: 10 });

  useEffect(() => { api.get('/companies/options').then((r) => setCompanies(r.data.companies)).catch(() => {}); }, []);

  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/contacts/${deleting._id}`); toast.success('Contact deleted'); setDeleting(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Contacts" subtitle="People at your target companies.">
        <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} className="me-1" />Add contact</button>
      </PageHeader>
      <div className="panel mb-3">
        <div className="row g-2">
          <div className="col-md-6"><input className="form-control" placeholder="Search by name, email or designation" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search contacts" /></div>
          <div className="col-md-6"><select className="form-select" value={company} onChange={(e) => { setCompany(e.target.value); setPage(1); }} aria-label="Company"><option value="">All companies</option>{companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
        </div>
      </div>
      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText="No contacts found. Add the first contact to get started." onRetry={reload} />
        {!loading && !error && data.length > 0 && (
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead><tr><th>Name</th><th>Designation</th><th>Company</th><th>Email</th><th>Phone</th><th /></tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c._id}>
                    <td className="fw-semibold">{c.firstName} {c.lastName}</td>
                    <td>{c.designation || '-'}</td>
                    <td>{c.company ? <Link to={`/companies/${c.company._id}`} className="text-decoration-none">{c.company.name}</Link> : '-'}</td>
                    <td>{c.email}</td><td>{c.phone || '-'}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-light me-1" onClick={() => setEditing(c)} aria-label="Edit contact"><Pencil size={14} /></button>
                      <button className="btn btn-sm btn-light text-danger" onClick={() => setDeleting(c)} aria-label="Delete contact"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onChange={setPage} />
      </div>
      {editing && <ContactForm initial={editing._id ? editing : null} companies={companies} defaultCompany={company} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {deleting && <ConfirmModal title="Delete contact" message={`Delete ${deleting.firstName} ${deleting.lastName}? This cannot be undone.`} confirmLabel="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
    </>
  );
}
