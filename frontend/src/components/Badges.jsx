const intentClass = (level) => ({ 'High Intent': 'intent-high', 'Medium Intent': 'intent-medium' }[level] || 'intent-low');

export function IntentBadge({ score = 0, level }) {
  return (
    <span className={`intent-badge ${intentClass(level)}`} title={level}>
      <strong>{score}</strong> {level?.replace(' Intent', '')}
    </span>
  );
}

const STATUS_COLORS = {
  Prospect: 'info', Customer: 'success', Inactive: 'secondary',
  New: 'primary', Contacted: 'info', Qualified: 'warning', Proposal: 'warning', Negotiation: 'warning', Converted: 'success', Lost: 'secondary',
  Draft: 'secondary', Active: 'success', Completed: 'primary',
  Pending: 'secondary', 'In Progress': 'info', Overdue: 'danger',
};

export function StatusBadge({ value }) {
  return <span className={`badge text-bg-${STATUS_COLORS[value] || 'secondary'} fw-medium`}>{value}</span>;
}
