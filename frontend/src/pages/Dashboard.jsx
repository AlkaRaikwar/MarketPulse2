import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { compactInr } from '../utils/format';

const C = { teal: '#0f766e', amber: '#c98a0b', ink: '#172033', slate: '#8e99b0', rose: '#be4b5b' };

function Metric({ label, value, hot }) {
  return (
    <div className="col-6 col-md-4 col-xl-3">
      <div className={`metric ${hot ? 'hot' : ''}`}>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
      </div>
    </div>
  );
}

function ChartPanel({ title, empty, children, height = 260 }) {
  return (
    <div className="col-12 col-lg-6">
      <div className="panel h-100">
        <h2>{title}</h2>
        {empty ? <div className="text-secondary py-5 text-center">No data yet.</div> : <div style={{ height }}><ResponsiveContainer>{children}</ResponsiveContainer></div>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { lastEvent } = useNotifications();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/analytics/dashboard').then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  }, []);
  useEffect(() => { load(); }, [load, lastEvent]); // refreshes when a real-time event arrives

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!data) return <Spinner />;
  const { metrics: m, charts: c } = data;
  const showCampaigns = user.role !== 'sales_rep';

  return (
    <>
      <PageHeader title={`Welcome back, ${user.name.split(' ')[0]}`} subtitle={data.scope === 'own' ? 'Showing your assigned accounts and leads.' : 'Live view of accounts, leads and campaigns.'} />
      <div className="row g-3 mb-4">
        <Metric label="Total companies" value={m.totalCompanies} />
        <Metric label="Total contacts" value={m.totalContacts} />
        <Metric label="Total leads" value={m.totalLeads} />
        <Metric label="High intent accounts" value={m.highIntentAccounts} hot />
        {showCampaigns && <Metric label="Active campaigns" value={m.activeCampaigns} />}
        <Metric label="Converted leads" value={m.convertedLeads} />
        <Metric label="Conversion rate" value={`${m.conversionRate}%`} />
        <Metric label="Revenue pipeline" value={compactInr(m.revenuePipeline)} />
      </div>

      <div className="row g-3">
        <ChartPanel title="Leads by status" empty={!c.leadsByStatus.length}>
          <BarChart data={c.leadsByStatus}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="status" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} />
            <Tooltip /><Bar dataKey="count" name="Leads" fill={C.teal} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartPanel>
        <ChartPanel title="Companies by industry" empty={!c.companiesByIndustry.length}>
          <BarChart data={c.companiesByIndustry} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis type="category" dataKey="industry" width={90} fontSize={12} />
            <Tooltip /><Bar dataKey="count" name="Companies" fill={C.ink} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartPanel>
        <ChartPanel title="Monthly lead generation" empty={!c.monthlyLeads.some((x) => x.count)}>
          <LineChart data={c.monthlyLeads}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={11} /><YAxis allowDecimals={false} fontSize={12} />
            <Tooltip /><Line type="monotone" dataKey="count" name="New leads" stroke={C.amber} strokeWidth={2.5} dot={{ r: 3 }} />
          </LineChart>
        </ChartPanel>
        <ChartPanel title="High-intent companies" empty={!c.highIntentCompanies.length}>
          <BarChart data={c.highIntentCompanies} layout="vertical" margin={{ left: 30 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" domain={[0, 100]} fontSize={12} /><YAxis type="category" dataKey="name" width={120} fontSize={12} />
            <Tooltip /><Bar dataKey="score" name="Intent score" fill={C.teal} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartPanel>
        {showCampaigns && (
          <ChartPanel title="Campaign performance" empty={!c.campaignPerformance.length}>
            <BarChart data={c.campaignPerformance}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={11} /><YAxis allowDecimals={false} fontSize={12} />
              <Tooltip /><Legend />
              <Bar dataKey="companies" name="Companies" fill={C.slate} /><Bar dataKey="enquiries" name="Enquiries" fill={C.amber} /><Bar dataKey="converted" name="Converted" fill={C.teal} />
            </BarChart>
          </ChartPanel>
        )}
        <ChartPanel title="Sales representative performance" empty={!c.repPerformance.length}>
          <BarChart data={c.repPerformance}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} />
            <Tooltip /><Legend />
            <Bar dataKey="totalLeads" name="Total leads" fill={C.slate} radius={[4, 4, 0, 0]} /><Bar dataKey="converted" name="Converted" fill={C.teal} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartPanel>
      </div>

      {c.highIntentCompanies.length > 0 && (
        <div className="panel mt-4">
          <h2>Start with these accounts</h2>
          <div className="d-flex flex-wrap gap-2">
            {c.highIntentCompanies.slice(0, 6).map((h) => (
              <Link key={h.id} to={`/companies/${h.id}`} className="btn btn-sm btn-outline-primary">{h.name} ({h.score})</Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
