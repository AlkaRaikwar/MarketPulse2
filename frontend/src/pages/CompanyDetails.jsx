import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import { IntentBadge, StatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { EVENT_LABELS, fmtDate, fmtDateTime, inr } from '../utils/format';

export default function CompanyDetails() {
  const { id } = useParams();
  const { can } = useAuth();
  const { lastEvent } = useNotifications();
  const [company, setCompany] = useState(null);
  const [error, setError] = useState('');
  const [activities, setActivities] = useState([]);
  const [actPage, setActPage] = useState({ page: 1, pages: 1 });
  const [contacts, setContacts] = useState([]);
  const [leads, setLeads] = useState([]);

  const load = useCallback(async () => {
    try {
      const [c, a, ct] = await Promise.all([
        api.get(`/companies/${id}`),
        api.get('/activities', { params: { company: id, limit: 10 } }),
        api.get('/contacts', { params: { company: id, limit: 50 } }),
      ]);
      setCompany(c.data.data);
      setActivities(a.data.data);
      setActPage(a.data.pagination);
      setContacts(ct.data.data);
      if (can('admin', 'sales_manager', 'sales_rep')) {
        const l = await api.get('/leads', { params: { company: id, limit: 50 } });
        setLeads(l.data.data);
      }
    } catch (e) { setError(errMsg(e)); }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load, lastEvent]);

  const loadMore = async () => {
    const next = actPage.page + 1;
    const r = await api.get('/activities', { params: { company: id, limit: 10, page: next } });
    setActivities((prev) => [...prev, ...r.data.data]);
    setActPage(r.data.pagination);
  };

  if (error) return <div className="alert alert-danger">{error} <Link to="/companies">Back to companies</Link></div>;
  if (!company) return <Spinner />;
  const levelClass = company.intentLevel === 'High Intent' ? '' : company.intentLevel === 'Medium Intent' ? 'medium' : 'low';

  return (
    <>
      <PageHeader title={company.name} subtitle={`${company.industry} - ${company.location}`}>
        <Link to="/companies" className="btn btn-light">Back to companies</Link>
      </PageHeader>

      <div className="row g-3">
        <div className="col-lg-5">
          <div className="panel h-100">
            <h2>Company information</h2>
            <dl className="row mb-0 small">
              <dt className="col-5 text-secondary fw-normal">Website</dt><dd className="col-7 text-break">{company.website || '-'}</dd>
              <dt className="col-5 text-secondary fw-normal">Status</dt><dd className="col-7"><StatusBadge value={company.status} /></dd>
              <dt className="col-5 text-secondary fw-normal">Size</dt><dd className="col-7">{company.size}</dd>
              <dt className="col-5 text-secondary fw-normal">Employees</dt><dd className="col-7">{company.employeeCount}</dd>
              <dt className="col-5 text-secondary fw-normal">Annual revenue</dt><dd className="col-7">{inr(company.annualRevenue)}</dd>
              <dt className="col-5 text-secondary fw-normal">Assigned to</dt><dd className="col-7">{company.assignedTo?.name || 'Unassigned'}</dd>
              <dt className="col-5 text-secondary fw-normal">Added</dt><dd className="col-7">{fmtDate(company.createdAt)}</dd>
            </dl>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="panel h-100">
            <h2>Buying intent</h2>
            <div className="d-flex align-items-center gap-3 mb-2">
              <div className="display-6 fw-bold">{company.intentScore}<small className="fs-6 text-secondary"> / 100</small></div>
              <IntentBadge score={company.intentScore} level={company.intentLevel} />
            </div>
            <div className={`score-bar ${levelClass} mb-3`}><div style={{ width: `${company.intentScore}%` }} /></div>
            {company.intentBreakdown?.length ? (
              <table className="table table-sm mb-0">
                <thead><tr><th>Activity</th><th className="text-end">Count</th><th className="text-end">Points each</th><th className="text-end">Points</th></tr></thead>
                <tbody>
                  {company.intentBreakdown.map((b) => (
                    <tr key={b.eventType}><td>{EVENT_LABELS[b.eventType] || b.eventType}</td><td className="text-end">{b.count}</td><td className="text-end">+{b.pointsPerEvent}</td><td className="text-end">{b.points}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="text-secondary mb-0">No website activity yet. The score updates automatically when this company visits the website.</p>}
            <small className="text-secondary d-block mt-2">Scores are capped at 100. 70+ is High Intent, 40-69 Medium, below 40 Low.</small>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="panel h-100">
            <h2>Activity timeline</h2>
            {activities.length === 0 ? <p className="text-secondary mb-0">No activity recorded yet.</p> : (
              <ul className="timeline">
                {activities.map((a) => (
                  <li key={a._id}>
                    <div className="fw-semibold">{EVENT_LABELS[a.eventType] || a.eventType}</div>
                    <small className="text-secondary">{fmtDateTime(a.timestamp)}{a.page ? ` - ${a.page}` : ''}</small>
                  </li>
                ))}
              </ul>
            )}
            {actPage.page < actPage.pages && <button className="btn btn-sm btn-outline-primary" onClick={loadMore}>Load more</button>}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="panel mb-3">
            <h2>Contacts ({contacts.length})</h2>
            {contacts.length === 0 ? <p className="text-secondary mb-0">No contacts for this company.</p> : (
              <ul className="list-unstyled mb-0">
                {contacts.map((c) => (
                  <li key={c._id} className="py-1"><strong>{c.firstName} {c.lastName}</strong> <span className="text-secondary">- {c.designation || 'No title'}</span><br /><small className="text-secondary">{c.email}{c.phone ? ` - ${c.phone}` : ''}</small></li>
                ))}
              </ul>
            )}
          </div>
          {can('admin', 'sales_manager', 'sales_rep') && (
            <div className="panel">
              <h2>Leads ({leads.length})</h2>
              {leads.length === 0 ? <p className="text-secondary mb-0">No leads for this company.</p> : (
                <ul className="list-unstyled mb-0">
                  {leads.map((l) => <li key={l._id} className="d-flex justify-content-between py-1"><span>{l.title}</span><StatusBadge value={l.status} /></li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
