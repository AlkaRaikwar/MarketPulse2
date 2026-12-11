import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import PageHeader from '../components/PageHeader';
import Pagination from '../components/Pagination';
import ListState from '../components/ListState';
import useList from '../hooks/useList';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import { fmtDateTime } from '../utils/format';

const TYPE_LABEL = {
  high_intent: 'High intent', lead_assigned: 'New lead', task_due: 'Task due', lead_status: 'Lead update', campaign_target: 'Campaign goal', info: 'Update',
};

export default function Notifications() {
  const navigate = useNavigate();
  const toast = useToast();
  const { refresh, lastEvent } = useNotifications();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, pagination, extra, loading, error, reload } = useList('/notifications', { page, limit: 15, unread: unreadOnly ? 'true' : '' });

  useEffect(() => { if (lastEvent) reload(); }, [lastEvent]); // eslint-disable-line

  const open = async (n) => {
    if (!n.isRead) { try { await api.put(`/notifications/${n._id}/read`); refresh(); reload(); } catch { /* ignore */ } }
    if (n.link) navigate(n.link);
  };
  const markAll = async () => {
    try { await api.put('/notifications/read-all'); toast.success('All notifications marked as read'); refresh(); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <PageHeader title="Notifications" subtitle={`${extra.unreadCount || 0} unread`}>
        <div className="form-check form-switch pt-2"><input className="form-check-input" type="checkbox" id="unread" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} /><label className="form-check-label" htmlFor="unread">Unread only</label></div>
        <button className="btn btn-outline-primary" onClick={markAll} disabled={!extra.unreadCount}>Mark all as read</button>
      </PageHeader>
      <div className="panel">
        <ListState loading={loading} error={error} empty={!data.length} emptyText="You are all caught up." onRetry={reload} />
        {!loading && !error && data.map((n) => (
          <div key={n._id} className={`d-flex justify-content-between gap-3 border rounded p-3 mb-2 ${n.isRead ? '' : 'notif-unread'}`} role="button" tabIndex={0} onClick={() => open(n)} onKeyDown={(e) => e.key === 'Enter' && open(n)}>
            <div><div className={n.isRead ? '' : 'fw-semibold'}>{n.message}</div><small className="text-secondary">{TYPE_LABEL[n.type] || 'Update'} - {fmtDateTime(n.createdAt)}</small></div>
            {!n.isRead && <span className="badge text-bg-primary align-self-start">New</span>}
          </div>
        ))}
        <Pagination pagination={pagination} onChange={setPage} />
      </div>
    </>
  );
}
