import Spinner from './Spinner';

// Shared loading / error / empty states for tables
export default function ListState({ loading, error, empty, emptyText = 'Nothing here yet.', onRetry }) {
  if (loading) return <Spinner />;
  if (error) {
    return (
      <div className="alert alert-danger d-flex justify-content-between align-items-center">
        <span>{error}</span>
        {onRetry && <button className="btn btn-sm btn-outline-danger" onClick={onRetry}>Try again</button>}
      </div>
    );
  }
  if (empty) return <div className="text-center text-secondary py-5">{emptyText}</div>;
  return null;
}
