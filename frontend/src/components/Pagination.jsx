export default function Pagination({ pagination, onChange }) {
  const { page = 1, pages = 1, total = 0 } = pagination || {};
  if (!total) return null;
  return (
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-3">
      <small className="text-secondary">{total} record{total === 1 ? '' : 's'} - page {page} of {pages}</small>
      <div className="btn-group btn-group-sm">
        <button className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
        <button className="btn btn-outline-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
      </div>
    </div>
  );
}
