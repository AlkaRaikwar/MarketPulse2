# MarketPulse

AI-ready B2B Sales & Marketing Intelligence Platform built on the **MERN** stack
(MongoDB, Express.js, React.js, Node.js). Inspired by Demandbase-style account-based marketing.

MarketPulse helps a business (in the sample scenario, a jewellery-ERP vendor) keep a database of
potential customer companies, track what those companies do on its website, calculate a **buying intent
score** on the backend, prioritize high-potential accounts, run campaigns and monitor sales performance.

> Build. Analyze. Prioritize. Convert.

See also: [`description.md`](description.md) (features and business logic) and
[`architecture.md`](architecture.md) (structure, database design, API reference).

## Project structure

```
marketpulse/
  backend/      Express + Mongoose REST API, JWT auth, Socket.IO
  frontend/     React (Vite) application
  demo-site/    "Karat ERP" demonstration website with the tracking script
  README.md  description.md  architecture.md
```

## Requirements

- Node.js 18 or newer
- MongoDB: a local install **or** a MongoDB Atlas connection string

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Open `backend/.env` and set the only value you must provide:

```
MONGODB_URI=mongodb://127.0.0.1:27017/marketpulse     # or your MongoDB Atlas URI
JWT_SECRET=use_a_long_random_string
```

Load demo data (optional but recommended), then start the API:

```bash
npm run seed
npm run dev        # or: npm start
```

The API runs on **http://localhost:5000**.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` and `/socket.io` to the backend.

#### Single-server mode (optional)

```bash
cd frontend && npm run build
cd ../backend && npm start
```

The backend then also serves the built React app at **http://localhost:5000**.

### 3. Demonstration website

With the backend running, open **http://localhost:5000/demo/index.html**.
Choose a company in the dark bar at the top ("Browsing as") and browse the pages. Events are sent to
MarketPulse and the company's intent score updates immediately.
Add `?campaign=<campaignId>` to a demo URL to attribute enquiries to a campaign.

## Demo accounts (after `npm run seed`)

Password for all accounts: `Password@123`

| Role               | Email                     |
|--------------------|---------------------------|
| Admin              | admin@marketpulse.com     |
| Sales Manager      | manager@marketpulse.com   |
| Sales Representative | rep@marketpulse.com     |
| Sales Representative | rep2@marketpulse.com    |
| Marketing Manager  | marketing@marketpulse.com |

`npm run seed` **resets the database**. Registration through the UI creates a Sales Representative
(the very first registered user on an empty database becomes Admin); an Admin can change roles in
User Management.

## Try the end-to-end workflow

1. Log in as **Admin** and add a company in *Companies*.
2. Log in as **Sales Manager**, assign the company to a representative.
3. Open the demo website, browse as that company, visit pricing, download the brochure and submit the
   contact form.
4. The score rises, the company becomes *High Intent* (70+), a lead is created and notifications arrive
   in real time (watch the bell icon while logged in as the assigned rep).
5. Log in as **Marketing Manager**, open *Campaigns*, create a campaign and add the matching companies.
6. Check *Dashboard* as any role to see role-scoped analytics.

## Environment variables (`backend/.env`)

| Variable        | Purpose                                   | Default                                   |
|-----------------|-------------------------------------------|-------------------------------------------|
| `PORT`          | API port                                  | `5000`                                    |
| `MONGODB_URI`   | MongoDB connection string                 | `mongodb://127.0.0.1:27017/marketpulse`   |
| `JWT_SECRET`    | Secret for signing tokens                 | (set your own)                            |
| `JWT_EXPIRES_IN`| Token lifetime                            | `7d`                                      |
| `CLIENT_URL`    | Allowed frontend origin (CORS, Socket.IO) | `http://localhost:5173`                   |

Never commit `.env`; it is listed in `.gitignore`.

## Testing

Test the API with Postman or curl using the endpoints in `architecture.md`. Verified scenarios include:
valid/invalid registration and login, unauthorized access (401), role restrictions (403), company CRUD with
search/filter/sort/pagination, activity recording and duplicate protection, intent score calculation,
campaign targeting, dashboard analytics, tasks and real-time notifications.

## Troubleshooting

- **`MongooseServerSelectionError`**: MongoDB is not running or `MONGODB_URI` is wrong.
- **401 after restarting with a new `JWT_SECRET`**: log in again.
- **Demo company list is empty**: run `npm run seed` or add companies in MarketPulse first.
