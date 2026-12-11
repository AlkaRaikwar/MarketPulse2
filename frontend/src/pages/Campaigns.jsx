import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Pencil, Plus } from 'lucide-react';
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
import { COMPANY_SIZE, fmtDate, toInputDate } from '../utils/format';

const STATUSES = ['Draft', 'Active', 'Completed'];
const EMPTY = { name: '', description: '', targetIndustry: '', targetLocation: '', targetSizes: [], minIntentScore: 0, goalConversions: 0, startDate: '', endDate: '', status: 'Draft' };

export function CampaignForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(initial ? { ...EMPTY, ...initial, startDate: toInputDate(initial.startDate), endDate: toInputDate(initial.endDate) } : EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleSize = (s) => setForm({ ...form, targetSizes: form.targetSizes.includes(s) ? form.targetSizes.filter((x) => x !== s) : [...form.targetSizes, s] });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter a campaign name';
    const min = Number(form.minIntentScore);
    if (Number.isNaN(min) || min < 0 || min > 100) errs.minIntentScore = 'Enter a score between 0 and 100';
    if (form.startDate && form.endDate && form.endDate < form.startDate) errs.endDate = 'End date cannot be before the start date';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    const payload = {
      name: form.name, description: form.description, targetIndustry: form.targetIndustry, targetLocation: form.targetLocation,
      targetSizes: form.targetSizes, minIntentScore: min, goalConversions: Number(form.goalConversions) || 0,
      startDate: form.startDate || null, endDate: form.endDate || null, status: form.status,
    };
    try {
      if (initial) await api.put(`/campaigns/${initial._id}`, payload);
      else await api.post('/campaigns', payload);
      toast.success(initial ? 'Campaign updated' : 'Campaign created');
      onSaved();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Modal title={initial ? 'Edit campaign' : 'Create campaign'} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate>
        <FormError message={error} />
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label">Campaign name</label>
            <input className={`form-control ${errors.name ? 'is-invalid' : ''}`} value={form.name} onChange={set('name')} />
            {fieldErr(errors, 'name')}
          </div>
          <div className="col-12"><label className="form-label">Objective</label><textarea className="form-control" rows="2" value={form.description} onChange={set('description')} /></div>
          <div className="col-md-6"><label className="form-label">Target industry</label><input className="form-control" value={form.targetIndustry} onChange={set('targetIndustry')} placeholder="e.g. Jewellery" /></div>
          <div className="col-md-6"><label className="form-label">Target location</label><input className="form-control" value={form.targetLocation} onChange={set('targetLocation')} placeholder="e.g. India" /></div>
          <div className="col-md-6">
            <label className="form-label">Minimum intent score</label>
            <input type="number" min="0" max="100" className={`form-control ${errors.minIntentScore ? 'is-invalid' : ''}`} value={form.minIntentScore} onChange={set('minIntentScore')} />
            {fieldErr(errors, 'minIntentScore')}
          </div>
          <div className="col-md-6">
            <label className="form-label">Company size</label>
            <div className="d-flex gap-3 pt-1">
              {COMPANY_SIZE.map((s) => (
                <div className="form-check" key={s}><input className="form-check-input" type="checkbox" id={`sz-${s}`} checked={form.targetSizes.includes(s)} onChange={() => toggleSize(s)} /><label className="form-check-label" htmlFor={`sz-${s}`}>{s}</label></div>
              ))}
            </div>
            <div className="form-text">Leave all unchecked to target any size.</div>
          </div>
          <div className="col-md-4"><label className="form-label">Start date</label><input type="date" className="form-control" value={form.startDate} onChange={set('startDate')} /></div>
          <div className="col-md-4">
            <label className="form-label">End date</label>
            <input type="date" className={`form-control ${errors.endDate ? 'is-invalid' : ''}`} value={form.endDate} onChange={set('endDate')} />
            {fieldErr(errors, 'endDate')}
          </div>
          <div className="col-md-4"><label className="form-label">Status</label><select className="form-select" value={form.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="col-md-6"><label className="form-label">Conversion goal</label><input type="number" min="0" className="form-control" value={form.goalConversions} onChange={set('goalConversions')} /><div className="form-text">You are notified when this many leads convert. 0 means no goal.</div></div>
        </div>
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save campaign'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Campaigns() {
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can('admin', 'marketing_manager');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search);
  const { data, pagination, loading, error, reload } = useList('/campaigns', { search: debounced, status, page, limit: 10 });

  const archive = async () => {
    setBusy(true);
    try { await api.delete(`/campaigns/${archiving._id}`); toast.success('Campaign archived'); setArchiving(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Campaigns" subtitle="Target the accounts most likely to buy.">
        {canEdit && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} className="me-1" />Create campaign</button>}
      </PageHeader>
      <div className="panel mb-3">
        <div className="row g-2">
          <div className="col-md-6"><input className="form-control" placeholder="Search by campaign name" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search campaigns" /></div>
          <div className="col-md-3"><select className="form-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
        </div>
      </div>
      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText={canEdit ? 'No campaigns yet. Create one to start targeting accounts.' : 'No campaigns yet.'} onRetry={reload} />
        {!loading && !error && data.length > 0 && (
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead><tr><th>Campaign</th><th>Status</th><th>Audience</th><th>Companies</th><th>Enquiries</th><th>Converted</th><th>Dates</th>{canEdit && <th />}</tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c._id}>
                    <td><Link to={`/campaigns/${c._id}`} className="fw-semibold text-decoration-none">{c.name}</Link><br /><small className="text-secondary">by {c.createdBy?.name}</small></td>
                    <td><StatusBadge value={c.status} /></td>
                    <td className="small">{[c.targetIndustry, c.targetLocation, c.minIntentScore ? `score ${c.minIntentScore}+` : null].filter(Boolean).join(' / ') || 'All accounts'}</td>
                    <td>{c.stats.totalCompanies}</td><td>{c.stats.enquiries}</td><td>{c.stats.convertedLeads} <small className="text-secondary">({c.stats.conversionRate}%)</small></td>
                    <td className="small">{fmtDate(c.startDate)} - {fmtDate(c.endDate)}</td>
                    {canEdit && (
                      <td className="text-end text-nowrap">
                        <button className="btn btn-sm btn-light me-1" onClick={() => setEditing(c)} aria-label="Edit campaign"><Pencil size={14} /></button>
                        <button className="btn btn-sm btn-light text-danger" onClick={() => setArchiving(c)} aria-label="Archive campaign"><Archive size={14} /></button>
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
      {editing && <CampaignForm initial={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {archiving && <ConfirmModal title="Archive campaign" message={`Archive "${archiving.name}"?`} confirmLabel="Archive" busy={busy} onConfirm={archive} onClose={() => setArchiving(null)} />}
    </>
  );
}
