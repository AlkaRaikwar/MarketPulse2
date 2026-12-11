import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../api/client';

// Fetches a paginated list from the backend (server-side pagination/search/filter/sort)
export default function useList(url, params = {}, enabled = true) {
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: 10 });
  const [extra, setExtra] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reqId = useRef(0);
  const key = JSON.stringify(params);

  const load = useCallback(async () => {
    if (!enabled) return;
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(Object.entries(JSON.parse(key)).filter(([, v]) => v !== '' && v != null));
      const res = await api.get(url, { params: clean });
      if (id !== reqId.current) return; // ignore stale responses
      setData(res.data.data);
      setPagination(res.data.pagination || {});
      setExtra(res.data);
    } catch (e) {
      if (id === reqId.current) setError(errMsg(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [url, key, enabled]);

  useEffect(() => { load(); }, [load]);
  return { data, pagination, extra, loading, error, reload: load };
}
