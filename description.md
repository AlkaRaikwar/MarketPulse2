# MarketPulse - Project Description

## 1. What it is

MarketPulse is a B2B sales and marketing intelligence platform. It gives sales and marketing teams one
place to:

- maintain potential customer **companies** and their **contacts**
- manage **leads** through seven stages
- record **website activity** from a demonstration site
- calculate a **buying intent score** (0-100) for every company on the backend
- run **campaigns** against companies that match a target audience
- follow up with **tasks** and receive real-time **notifications**
- monitor everything on a role-aware **analytics dashboard**

The sample business is a jewellery-ERP vendor ("Karat ERP") selling to jewellery manufacturers,
wholesalers and retailers.

## 2. Problem solved

| Problem (from the brief)                        | How MarketPulse addresses it                        |
|-------------------------------------------------|-----------------------------------------------------|
| No central database of potential customers      | Companies and Contacts modules                      |
| Cannot see which companies are interested       | Activity tracking and Activity timeline per company |
| Do not know who is likely to buy                | Backend intent scoring and High/Medium/Low class    |
| Reps cannot prioritize leads                    | Sort by intent score, high-intent notifications     |
| Marketing cannot find the right audience        | Campaign audience matching                          |
| Managers lack a dashboard                       | Analytics dashboard with aggregation pipelines      |

## 3. Roles and permissions

| Capability                         | Admin | Sales Manager | Sales Rep        | Marketing Manager |
|------------------------------------|:-----:|:-------------:|:----------------:|:-----------------:|
| Manage users and roles             | Yes   | No            | No               | No                |
| View companies                     | All   | All           | Assigned only    | All               |
| Create / edit / archive companies  | Yes   | Yes           | No               | No                |
| Assign companies and leads         | Yes   | Yes           | No               | No                |
| Contacts (add / edit / delete)     | Yes   | Yes           | Assigned companies | View only on company page |
| Leads                              | All   | All           | Assigned only    | No                |
| Tasks                              | All   | All           | Own              | No                |
| Create / edit campaigns            | Yes   | View only     | No               | Yes               |
| Dashboard                          | All data | All data   | Own data         | All data          |
| Notifications and profile          | Yes   | Yes           | Yes              | Yes               |

Permissions are enforced **twice**: React route guards hide pages, and the Express API validates the JWT
and role on every request (`middleware/auth.js`). Data is also scoped on the server (a sales rep can
never read another rep's companies or leads, even by guessing an ID).

## 4. Modules

1. **Authentication and users** - register, login, logout, bcrypt hashing, JWT, protected routes and APIs,
   role-based authorization, profile update, password change, admin user management.
2. **Companies** - CRUD, archive/restore, search by name, filters (industry, location, size, status),
   sorting (intent score, revenue, name, date), server-side pagination.
3. **Contacts and leads** - multiple contacts per company; leads linked to company and contact, assigned
   to reps, statuses New / Contacted / Qualified / Proposal / Negotiation / Converted / Lost, notes,
   follow-up dates (an automatic follow-up task is created), conversion tracking.
4. **Website activity tracking** - the `demo-site` (Home, Product, Pricing, About, Contact, brochure
   download) loads `tracker.js`, which posts events to the backend. Visitors are linked to companies
   through a simulated "Browsing as" selector (as allowed by the brief).
5. **Buying intent scoring engine** - see section 5.
6. **Campaigns** - target industry, location, company sizes and minimum intent score; match and add
   companies; statuses Draft / Active / Completed; analytics for targeted companies, contacts, enquiries,
   converted leads and conversion rate; archive.
7. **Analytics dashboard** - eight metrics and six charts built with MongoDB aggregation pipelines.
8. **Tasks and notifications** - tasks with due dates and statuses; overdue detection; real-time
   Socket.IO notifications that are also stored in MongoDB.

## 5. Intent scoring

| Activity                | Points |
|-------------------------|-------:|
| Homepage visit          | +5     |
| Product page visit      | +10    |
| Pricing page visit      | +20    |
| Brochure download       | +15    |
| Contact form submission | +30    |
| Repeated visit          | +10    |

- Calculated **only on the backend** (`services/intentService.js`) whenever an activity is recorded.
- The score is recomputed from stored activities with an aggregation, summed and **capped at 100**.
- Classification: **0-39 Low**, **40-69 Medium**, **70-100 High Intent**.
- The company stores `intentScore`, `intentLevel` and `intentBreakdown`, shown in the listing
  (sortable) and in company details.
- **Duplicate protection:** every event carries a client-generated `eventId` with a unique index. A repeated
  `eventId` is acknowledged but never processed twice. The demo tracker uses stable ids per session and
  page, so refreshing a page does not inflate the score.
- Example: Homepage 5 + Product 10 + Pricing 20 + Brochure 15 + Form 30 = **80 (High Intent)**.

## 6. Notifications

Created, stored in MongoDB and pushed live over Socket.IO when:

1. a company becomes High Intent
2. a lead is assigned (manually or from a website enquiry)
3. a follow-up task is due within 24 hours (background job runs every minute)
4. a lead changes status
5. a campaign reaches its conversion goal

## 7. Website enquiry flow

A contact-form submission on the demo site records the activity (+30), creates a contact (if the email is
new), creates a **Website** lead assigned to the company's owner (or notifies managers if unassigned),
attributes it to a campaign when the page was opened with `?campaign=<id>`, and recalculates the score.

## 8. Scope

All work follows the project documentation. The optional AI extensions in section 12 of the brief
(AI summary, assistant, natural-language search, advanced scoring, campaign generator) are marked
optional there and are **not** included in this submission.
