module.exports = {
  ROLES: ['admin', 'sales_manager', 'sales_rep', 'marketing_manager'],
  COMPANY_STATUS: ['Prospect', 'Customer', 'Inactive'],
  COMPANY_SIZE: ['Small', 'Medium', 'Large'],
  LEAD_STATUS: ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'],
  CAMPAIGN_STATUS: ['Draft', 'Active', 'Completed'],
  TASK_STATUS: ['Pending', 'In Progress', 'Completed', 'Overdue'],
  EVENT_TYPES: [
    'homepage_visit',
    'product_page_visit',
    'pricing_page_visit',
    'brochure_download',
    'contact_form_submission',
    'repeated_visit',
  ],
  // Module 5 - initial scoring rules
  SCORE_RULES: {
    homepage_visit: 5,
    product_page_visit: 10,
    pricing_page_visit: 20,
    brochure_download: 15,
    contact_form_submission: 30,
    repeated_visit: 10,
  },
  MAX_SCORE: 100,
  HIGH_INTENT_MIN: 70,
  MEDIUM_INTENT_MIN: 40,
};
