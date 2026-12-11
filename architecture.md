# MarketPulse - Architecture

## 1. Overview

```
 Browser (React SPA, Vite)             Demo website (static HTML + tracker.js)
        |  Axios /api + Socket.IO                     |  fetch POST /api/activities
        v                                             v
 +--------------------------------------------------------------+
 |  Express app (app.js)   cors | json | routes | error handler  |
 |  Socket.IO server (JWT-authenticated rooms: user:<id>)        |
 |  routes -> middleware(auth, role, ObjectId) -> controllers    |
 |  controllers -> services (intent, campaign, notification,     |
 |                           task scheduler, access scoping)     |
 +----------------------------+---------------------------------+
                              |  Mongoose
                              v
                         MongoDB (9 collections)
```

- **Frontend**: React 18, React Router, Axios, Recharts, Bootstrap 5, socket.io-client.
- **Backend**: Node.js, Express 4, Mongoose 8, JWT, bcryptjs, Socket.IO, express-rate-limit.
- **Database**: MongoDB (local or Atlas).

## 2. Backend structure

```
backend/
  server.js            HTTP server, DB connect, Socket.IO, task scheduler
  app.js               Express app, routes, static hosting for /demo and frontend/dist
  config/              db.js (connection), constants.js (roles, enums, scoring rules)
  models/              User, Company, Contact, Lead, Activity, Campaign,
                       CampaignAccount, Task, Notification
  controllers/         Request handling and business rules per module
  routes/              Route definitions and role restrictions
  middleware/          auth.js (protect, authorize), validateObjectId.js, errorHandler.js
  services/            intentService, campaignService, notificationService,
                       taskService, accessService, socket
  utils/               ApiError, asyncHandler, helpers, pick, token, seed.js
```

Business logic lives in controllers and services; route files only declare paths and permissions.
Errors flow through `errorHandler.js`, which maps Mongoose validation errors (400), cast errors (400),
duplicate keys (409), JWT errors (401) and `ApiError`s to a consistent JSON shape:
`{ "success": false, "message": "...", "errors": [...] }`.

## 3. Database design

### Collections and relationships

```
Users 1 ---- * Companies (assignedTo)          Companies 1 ---- * Contacts
Users 1 ---- * Leads (assignedTo)              Companies 1 ---- * Leads
Contacts 1 -- * Leads (optional)               Companies 1 ---- * Activities
Campaigns * -- * Companies  (via CampaignAccounts)
Users 1 ---- * Tasks (assignedTo)              Companies / Leads 1 -- * Tasks (optional)
Users 1 ---- * Notifications                   Campaigns 1 ---- * Leads / Activities (optional)
```

| Collection        | Key fields                                                                                   | Indexes |
|-------------------|----------------------------------------------------------------------------------------------|---------|
| **Users**         | name, email (unique), password (bcrypt, `select:false`), role, phone, isActive               | email unique; role+isActive |
| **Companies**     | name, website, industry, location, employeeCount, annualRevenue, size, status, intentScore, intentLevel, intentBreakdown[], assignedTo, isArchived, createdBy | name; industry+location+size+status; intentScore; annualRevenue; assignedTo |
| **Contacts**      | firstName, lastName, email, phone, designation, company(ref), createdBy                      | company+email unique; names |
| **Leads**         | title, company, contact, assignedTo, status, value, source, campaign, notes[], followUpDate, convertedAt, createdBy | status; assignedTo+status; company; createdAt |
| **Activities**    | company, visitorId, eventType, page, sessionId, eventId (unique), campaign, metadata, timestamp | eventId unique; company+timestamp; company+eventType |
| **Campaigns**     | name, description, targetIndustry, targetLocation, targetSizes[], minIntentScore, goalConversions, goalNotified, startDate, endDate, status, isArchived, createdBy | status+isArchived; createdBy |
| **CampaignAccounts** | campaign, company, addedBy                                                                | campaign+company unique; company |
| **Tasks**         | title, description, assignedTo, createdBy, company, lead, dueDate, status, completedAt, reminderSent, autoFollowUp | assignedTo+status+dueDate; lead |
| **Notifications** | user, type, message, link, isRead                                                            | user+isRead+createdAt |

All schemas use `timestamps: true`, required-field validation and enums for statuses. Intent fields on
Company are written only by the scoring service (they are not in the editable-field whitelist).

## 4. Authentication and authorization

1. `POST /api/auth/login` verifies the bcrypt hash and returns a signed JWT (`JWT_EXPIRES_IN`).
2. The frontend stores the token and sends `Authorization: Bearer <token>` (Axios interceptor).
3. `protect` verifies the token, loads the user and rejects missing/expired tokens or deactivated users.
4. `authorize(...roles)` enforces role permissions per route.
5. `accessService` scopes data: sales reps only see companies/leads assigned to them
   (`assertCompanyAccess`, `companyScope`, `leadScope`).
6. Sockets are authenticated with the same JWT before joining their private room.
7. The public tracking endpoint (`POST /api/activities`) is rate limited (120 requests/minute/IP) and
   validates every field.

## 5. Real-time notifications

`notificationService.notifyUser()` writes a `Notification` document and emits `notification` to room
`user:<id>`. The React `NotificationContext` connects with the JWT, shows a toast, increments the unread
badge and refreshes open pages. `taskService` runs every minute to flag overdue tasks and send
due-in-24-hours reminders once per task.

## 6. API reference

Base URL: `http://localhost:5000/api`. All endpoints except those marked *public* need
`Authorization: Bearer <token>`. List endpoints accept `page` and `limit` and return
`{ success, data, pagination: { page, limit, total, pages } }`.

### Auth
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/auth/register` | public | Register (first user = admin, then sales_rep) |
| POST | `/auth/login` | public | Log in, returns token + user |
| POST | `/auth/logout` | any | Log out (client discards token) |
| GET | `/auth/me` | any | Current user |
| PUT | `/auth/profile` | any | Update name, email, phone |
| PUT | `/auth/password` | any | Change password (`currentPassword`, `newPassword`) |

### Users
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | `/users?search&role&all` | admin; sales_manager (active sales staff only) |
| POST | `/users` | admin |
| PUT | `/users/:id` | admin (details, role, isActive, password reset) |
| DELETE | `/users/:id` | admin |

### Companies
| Method | Endpoint | Access | Notes |
|--------|----------|--------|-------|
| GET | `/companies?search&industry&location&size&status&intentLevel&sortBy&order` | all roles | `sortBy`: intentScore, annualRevenue, name, createdAt, employeeCount |
| GET | `/companies/options` | all roles | Industries, locations and company names for dropdowns |
| GET | `/companies/:id` | all roles | Sales reps: assigned companies only |
| POST | `/companies` | admin, sales_manager | |
| PUT | `/companies/:id` | admin, sales_manager | Intent fields cannot be edited |
| DELETE | `/companies/:id` | admin, sales_manager | Archives (soft delete) |
| PUT | `/companies/:id/restore` | admin, sales_manager | |

### Contacts
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | `/contacts?search&company` | all roles (reps: assigned companies) |
| POST / PUT / DELETE | `/contacts`, `/contacts/:id` | admin, sales_manager, sales_rep |

### Leads (admin, sales_manager, sales_rep)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/leads?status&company&assignedTo&search` | List (reps: own leads) |
| GET | `/leads/:id` | Details with notes |
| POST | `/leads` | Create (reps are auto-assigned) |
| PUT | `/leads/:id` | Update status, assignee (managers), value, follow-up date |
| POST | `/leads/:id/notes` | Add a note |
| DELETE | `/leads/:id` | admin, sales_manager |

### Activities
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/activities` | **public**, rate limited | Record an event: `companyId`, `eventType`, `sessionId`, `eventId`, optional `page`, `visitorId`, `campaignId`, `metadata` |
| GET | `/activities?company&eventType` | authenticated | Timeline (reps: assigned companies) |
| GET | `/public/demo-companies` | **public** | Company list for the demo site's simulated identity |

Event types: `homepage_visit`, `product_page_visit`, `pricing_page_visit`, `brochure_download`,
`contact_form_submission`, `repeated_visit`. Response: `{ success, duplicate, intentScore, intentLevel }`.

### Campaigns
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | `/campaigns?search&status` | admin, sales_manager, marketing_manager |
| GET | `/campaigns/:id` | same (details, stats, companies) |
| POST / PUT / DELETE | `/campaigns`, `/campaigns/:id` | admin, marketing_manager (edit/archive: creator or admin) |
| GET | `/campaigns/:id/matches` | Companies matching the audience |
| POST | `/campaigns/:id/accounts` | `{ companyIds: [...] }` or `{ autoMatch: true }` |
| DELETE | `/campaigns/:id/accounts/:companyId` | Remove a company |

### Tasks (admin, sales_manager, sales_rep)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/tasks?status&search&assignedTo&company` | Reps see tasks assigned to or created by them |
| POST | `/tasks` | Reps can only assign to themselves |
| PUT | `/tasks/:id` | Update fields or status |
| PUT | `/tasks/:id/complete` | Mark completed |
| DELETE | `/tasks/:id` | Delete |

### Notifications and analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/notifications?unread&page` | List with `unreadCount` |
| PUT | `/notifications/:id/read` | Mark one as read |
| PUT | `/notifications/read-all` | Mark all as read |
| GET | `/analytics/dashboard` | Metrics + chart data, scoped by role |

## 7. Frontend structure

```
frontend/src/
  api/client.js          Axios instance (token interceptor, 401 handling)
  context/               AuthContext, ToastContext, NotificationContext (Socket.IO)
  hooks/                 useDebounce, useList (server-side pagination/search/filter)
  components/            Layout, ProtectedRoute, Modal, ConfirmModal, Pagination, ListState,
                         Badges, PageHeader, Spinner, FormError
  pages/                 Login, Register, Dashboard, Companies, CompanyDetails, Contacts, Leads,
                         Campaigns, CampaignDetails, Tasks, Notifications, UserManagement, Profile
  utils/format.js        Formatting helpers and shared enums
```

Every list page shows loading, error (with retry) and empty states; forms validate on the client and show
backend messages; mutations show success/failure toasts; search inputs are debounced.

## 8. Dashboard analytics

`GET /analytics/dashboard` runs MongoDB aggregation pipelines (`$group`, `$match`, `$lookup`,
`$dateToString`, `$cond`) for: leads by status, companies by industry, monthly lead generation
(12 months, gaps filled), campaign performance, high-intent companies, and sales representative
performance. Metrics: total companies, contacts, leads, high-intent accounts, active campaigns, converted
leads, conversion rate and revenue pipeline (sum of value for open leads). Sales reps receive only their
own figures.

## 9. Security and reliability checklist

- Passwords hashed with bcrypt (12 rounds); never returned by the API.
- JWT validated on the backend; secrets only in environment variables.
- Role checks and data scoping on the server; ObjectIds validated; 404 for missing records.
- Whitelisted fields on create/update (no mass assignment, no manual intent score).
- Centralized error handling with correct HTTP status codes.
- Indexes on frequently queried fields; server-side pagination for all lists.
