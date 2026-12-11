import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import { IntentBadge, StatusBadge } from '../components/Badges';
import { CampaignForm } from './Campaigns';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fmtDate } from '../utils/format';

function Stat({ label, value }) {
  return <div className="col-6 col-md-4 col-xl"><div className="metric"><div className="label">{label}</div><div className="value">{value}</div></div></div>;
}

export default function CampaignDetails() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can('admin', 'marketing_manager');
  const [info, setInfo] = useState(null);
  const [matches, setMatches] = useState([]);
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.get(`/campaigns/${id}`);
      setInfo(r.data);
      if (canEdit) setMatches((await api.get(`/campaigns/${id}/matches`)).data.data);
    } catch (e) { setError(errMsg(e)); }
  }, [id, canEdit]);
  useEffect(() => { load(); }, [load]);

  const addAccounts = async (body) => {
    setBusy(true);
    try {
      const r = await api.post(`/campaigns/${id}/accounts`, body);
      toast.success(`${r.data.added} compan${r.data.added === 1 ? 'y' : 'ies'} added to the campaign`);
      setPicked([]);
      load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const removeAccount = async (companyId) => {
    try { await api.delete(`/campaigns/${id}/accounts/${companyId}`); toast.success('Company removed'); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };

  if (error) return <div className="alert alert-danger">{error} <Link to="/campaigns">Back to campaigns</Link></div>;
  if (!info) return <Spinner />;
  const { data: c, stats, companies } = info;
  const unselected = matches.filter((m) => !m.selected);

  return (
    <>
      <PageHeader title={c.name} subtitle={c.description}>
        <Link to="/campaigns" className="btn btn-light">Back to campaigns</Link>
        {canEdit && <button className="btn btn-outline-primary" onClick={() => setEditing(true)}>Edit campaign</button>}
      </PageHeader>

      <div className="panel mb-3">
        <div className="d-flex flex-wrap gap-4 small">
          <div><span className="text-secondary">Status</span><br /><StatusBadge value={c.status} /></div>
          <div><span className="text-secondary">Industry</span><br />{c.targetIndustry || 'Any'}</div>
          <div><span className="text-secondary">Location</span><br />{c.targetLocation || 'Any'}</div>
          <div><span className="text-secondary">Sizes</span><br />{c.targetSizes?.length ? c.targetSizes.join(', ') : 'Any'}</div>
          <div><span className="text-secondary">Minimum intent</span><br />{c.minIntentScore}</div>
          <div><span className="text-secondary">Dates</span><br />{fmtDate(c.startDate)} - {fmtDate(c.endDate)}</div>
          <div><span className="text-secondary">Created by</span><br />{c.createdBy?.name}</div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <Stat label="Targeted companies" value={stats.totalCompanies} />
        <Stat label="Contacts targeted" value={stats.totalContacts} />
        <Stat label="Enquiries" value={stats.enquiries} />
        <Stat label="Converted leads" value={stats.convertedLeads} />
        <Stat label="Conversion rate" value={`${stats.conversionRate}%`} />
      </div>

      {canEdit && (
        <div className="panel mb-3">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <h2 className="mb-0">Companies matching this audience ({matches.length})</h2>
            <div className="d-flex gap-2">
              <button className="btn btn-sm btn-outline-primary" disabled={busy || !picked.length} onClick={() => addAccounts({ companyIds: picked })}>Add selected ({picked.length})</button>
              <button className="btn btn-sm btn-primary" disabled={busy || !unselected.length} onClick={() => addAccounts({ autoMatch: true })}>Add all matching</button>
            </div>
          </div>
          {matches.length === 0 ? <p className="text-secondary mb-0">No companies match the target audience yet. Adjust the industry, location, size or minimum intent score.</p> : (
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead><tr><th /><th>Company</th><th>Industry</th><th>Location</th><th>Size</th><th>Intent</th><th>In campaign</th></tr></thead>
                <tbody>
                  {matches.map((m) => (
                    <tr key={m._id}>
                      <td><input type="checkbox" className="form-check-input" disabled={m.selected} checked={picked.includes(m._id)} onChange={(e) => setPicked(e.target.checked ? [...picked, m._id] : picked.filter((x) => x !== m._id))} aria-label={`Select ${m.name}`} /></td>
                      <td>{m.name}</td><td>{m.industry}</td><td>{m.location}</td><td>{m.size}</td>
                      <td><IntentBadge score={m.intentScore} level={m.intentLevel} /></td>
                      <td>{m.selected ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="panel">
        <h2>Companies in this campaign ({companies.length})</h2>
        {companies.length === 0 ? <p className="text-secondary mb-0">No companies have been added yet.</p> : (
          <div className="table-responsive">
            <table className="table table-sm mb-0">
              <thead><tr><th>Company</th><th>Industry</th><th>Location</th><th>Intent</th><th>Status</th>{canEdit && <th />}</tr></thead>
              <tbody>
                {companies.map((co) => (
                  <tr key={co._id}>
                    <td><Link to={`/companies/${co._id}`} className="text-decoration-none fw-semibold">{co.name}</Link></td>
                    <td>{co.industry}</td><td>{co.location}</td>
                    <td><IntentBadge score={co.intentScore} level={co.intentLevel} /></td>
                    <td><StatusBadge value={co.status} /></td>
                    {canEdit && <td className="text-end"><button className="btn btn-sm btn-light text-danger" onClick={() => removeAccount(co._id)}>Remove</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editing && <CampaignForm initial={c} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
    </>
  );
}
