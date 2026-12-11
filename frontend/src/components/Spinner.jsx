export default function Spinner({ full = false, label = 'Loading...' }) {
  return (
    <div className={`d-flex align-items-center justify-content-center gap-2 text-secondary ${full ? 'vh-100' : 'py-5'}`}>
      <div className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
