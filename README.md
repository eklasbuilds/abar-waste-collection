# Abar: Smart Waste Collection and Recycling Platform

Customers book waste pickups, operators collect and weigh the waste, and admins run the service. Customers pay for the weight that was actually collected, and every kilogram is recorded as recycled or not.

"Abar" is Bangla for "again".

| | URL |
| --- | --- |
| Live website | _add after deploying_ |
| Live API | _add after deploying_ |
| Repository | https://github.com/eklasbuilds/abar-waste-collection |

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@abar.example | AbarAdmin2026 |
| Operator | operator@abar.example | AbarOperator2026 |
| Customer | customer@abar.example | AbarCustomer2026 |

These exist after `npm run seed`. They hold sample data only.

## Built with

- **Website:** Next.js (App Router), React, TypeScript, Tailwind CSS, DaisyUI, Motion, Recharts, TanStack Query, React Hook Form, Zod
- **API:** Express, TypeScript, MongoDB with Mongoose, Better Auth with JWT, Zod
- **Services:** SSLCommerz (payments), Google Gemini (waste assistant), Cloudinary (images), Google login

## What each role can do

**Customer** (`/dashboard`): request a pickup in steps, follow it on a timeline, cancel it before collection, pay the final fee, retry failed payments, and see payment history.

**Operator** (`/operator/dashboard`): confirm pickup times, record actual weights with an optional photo, confirm the calculated fee, and record recycling for each category.

**Admin** (`/admin/dashboard`): approve and assign, reassign, reject or cancel requests; manage categories, prices, operators, areas and recycling centers; and see reports by month, area, category and center.

### Request workflow

```
REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED
     └─────────┴───────────┴──→ REJECTED or CANCELLED
```

## Run it locally

You need Node.js 20 or newer. Use three terminals.

**1. Database** (skip this if you use MongoDB Atlas)

```bash
cd server
npm install
cp .env.example .env
npm run db
```

**2. API.** First set `BETTER_AUTH_SECRET` in `server/.env`. Generate one with `openssl rand -base64 32`.

```bash
cd server
npm run seed
npm run dev
```

**3. Website**

```bash
cd client
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

### Commands (in `server/`)

| Command | What it does |
| --- | --- |
| `npm run seed` | Adds the demo accounts and sample data. It stops if the database already has requests. |
| `npm run create-admin` | Creates an admin from the `ADMIN_*` values in `.env`. This is the only way to create one. |
| `npm test` | Runs the workflow, payment, permission and validation tests on a temporary database. |

## Environment variables

`server/.env.example` and `client/.env.example` list every variable.

| Service | Variables | Without them |
| --- | --- | --- |
| SSLCommerz | `SSLCZ_*` | Already set to the public sandbox store. |
| Gemini | `GEMINI_API_KEY` | The assistant says it is not set up. |
| Google login | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Email login still works. |
| Cloudinary | `CLOUDINARY_*` | Uploads are saved in `server/uploads` in development. Production needs these. |

## Deploy

1. **MongoDB Atlas:** create a cluster and a database user, and allow access from your API host. Put its connection string in `server/.env` and run `npm run seed` once.
2. **API on Vercel:** import the repository with `server` as the root directory. Add the variables from `server/.env.example`, except the `ADMIN_*`, `DEMO_*` and `PORT` ones. Use a new `BETTER_AUTH_SECRET`.
3. **Website on Vercel:** import the repository again with `client` as the root directory. Set `NEXT_PUBLIC_API_URL` to the API's URL.
4. **Connect them:** on the API, set `CLIENT_URL` to the website's URL and `SERVER_URL` to the API's own URL, with no trailing slash. Redeploy the API.
5. **Google login:** in Google Cloud, add `<CLIENT_URL>/api/auth/callback/google` as an authorized redirect URI.
6. **SSLCommerz:** set the store's IPN URL to `<SERVER_URL>/api/payments/callback/ipn`.
7. Check `<SERVER_URL>/api/health`. It shows which services are configured.

## How the important parts work

- **Login:** Better Auth runs on the API, and the website forwards `/api/auth` to it, so the session is an httpOnly cookie on the website's own domain. The website gets a 15-minute JWT and sends it as `Authorization: Bearer <token>`. The API verifies the token, then loads the user's current role and status from the database on every request.
- **Roles:** registration always creates a customer. Only an admin can create operators.
- **Prices:** the API reads unit prices from the database when a request is made and stores them on the request. It calculates every fee itself and ignores any amount sent by the browser.
- **Payments:** returning from the gateway does not mark anything as paid. The API asks SSLCommerz to confirm the transaction ID, amount and currency first. A database index allows only one successful payment per request.
- **Recycling:** recyclable and non-recyclable weight must add up to the collected weight. A request can only be completed once every category is processed.

## API

All paths start with `/api`. Errors look like `{ "message", "code", "errors" }`.

| Access | Endpoints |
| --- | --- |
| Public | `GET /health`, `/categories`, `/categories/:id`, `/areas`; `POST /ai/chat` |
| Any account | `GET/PATCH /me`; `GET /notifications`; `PATCH /notifications/read-all`, `/notifications/:id/read`; `POST /uploads/:kind` |
| Customer | `GET/POST /requests`; `GET /requests/stats`, `/requests/:id`; `POST /requests/:id/cancel`; `POST /payments/initiate`, `/payments/:tranId/verify`; `GET /payments`, `/payments/:tranId` |
| Operator | `GET /operator/stats`, `/operator/requests`, `/operator/requests/:id`, `/operator/recycling-centers`; `POST /operator/requests/:id/schedule`, `/collect`, `/confirm-fee`, `/complete`; `PUT /operator/requests/:id/recycling/:itemId` |
| Admin | `GET /admin/stats`; create, read, update and delete on `/admin/categories`, `/admin/areas`, `/admin/recycling-centers`, `/admin/operators`; `GET /admin/requests`, `/admin/requests/:id`; `POST /admin/requests/:id/approve`, `/reassign`, `/reject`, `/cancel`; `DELETE /admin/requests/:id` |

Lists accept `page`, `limit`, `sort`, `order` and `q`, plus filters such as `status` and `paymentStatus`.
