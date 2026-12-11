export const inr = (n = 0) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
export const compactInr = (n = 0) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 }).format(n);
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const toInputDateTime = (d) => {
  if (!d) return '';
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
};
export const EVENT_LABELS = {
  homepage_visit: 'Homepage visit',
  product_page_visit: 'Product page visit',
  pricing_page_visit: 'Pricing page visit',
  brochure_download: 'Brochure download',
  contact_form_submission: 'Contact form submission',
  repeated_visit: 'Repeated visit',
};
export const ROLE_LABELS = { admin: 'Admin', sales_manager: 'Sales Manager', sales_rep: 'Sales Representative', marketing_manager: 'Marketing Manager' };
export const LEAD_STATUS = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'];
export const TASK_STATUS = ['Pending', 'In Progress', 'Completed', 'Overdue'];
export const COMPANY_SIZE = ['Small', 'Medium', 'Large'];
export const COMPANY_STATUS = ['Prospect', 'Customer', 'Inactive'];
