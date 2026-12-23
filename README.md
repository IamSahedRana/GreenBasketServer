# GreenBasket Server

The backend API for **GreenBasket**, a full-stack grocery e-commerce platform. This service powers authentication, catalog management, carts, orders, Stripe payments, role-based dashboards, image uploads, and the AI shopping assistant.

- **Client Repo:** [GreenBasket (Client)](https://github.com/IamSahedRana/GreenBasket)
- **Live API:** https://green-basket-server-five.vercel.app/

## Features

### Public / Customer
- Public catalog APIs: categories, stores, and products (list/detail)
- Authentication via Better Auth (email/password + optional Google)
- Cart API with single-store enforcement, quantity checks, and stock validation
- Server-side order creation with total recalculation
- Stripe Checkout session creation, confirm/abandon handlers, and webhook settlement
- Customer order history, order details, and cancellation
- Customer stats and AI assistant endpoint

### Store Manager
- Store-scoped product CRUD
- Store-scoped order list/detail/status updates
- Manager stats and own-store profile endpoint

### Admin
- Category CRUD
- Store create/list/update/assign manager
- Manager list/details
- Platform stats and transaction list

## Tech Stack

- **Runtime:** Node.js, Express 5, TypeScript (ESM)
- **Database:** MongoDB, Mongoose
- **Auth:** Better Auth (MongoDB adapter)
- **Payments:** Stripe
- **Validation:** Zod
- **Uploads/Email:** Multer, Nodemailer, imgbb
- **AI:** Google GenAI (Gemini)

## NPM Packages

### Dependencies
- `@google/genai`
- `better-auth`
- `cors`
- `dotenv`
- `express`
- `helmet`
- `mongodb`
- `mongoose`
- `multer`
- `nodemailer`
- `stripe`
- `zod`

### Dev Dependencies
- `@types/cors`
- `@types/express`
- `@types/multer`
- `@types/node`
- `@types/nodemailer`
- `tsx`
- `typescript`

## Environment Variables

Create `green-basket-server/.env` (see `.env.example`).

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API port (default `5000`). |
| `MONGODB_URI` | Yes | MongoDB connection string. |
| `BETTER_AUTH_SECRET` | Yes | Secret used by Better Auth. |
| `BETTER_AUTH_URL` | Yes | Base URL of the client app used by Better Auth trusted origins/callbacks. |
| `CLIENT_URL` | Yes | Allowed client origin for CORS. |
| `SERVER_URL` | Yes | Public server base URL. |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth client ID. |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret. |
| `STRIPE_SECRET_KEY` | Optional | Stripe secret key (required for Stripe checkout). |
| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe webhook signing secret (required for webhook verification). |
| `GEMINI_API_KEY` | Optional | Gemini API key for the AI assistant. |
| `GEMINI_MODEL` | Optional | Gemini model (default `gemini-2.0-flash`). |
| `IMGBB_API_KEY` | Optional | imgbb key for image uploads. |
| `SMTP_USER` | Optional | SMTP user for email (password reset). |
| `SMTP_PASS` | Optional | SMTP password/app password. |
| `ADMIN_EMAIL` | Optional | Admin email for `npm run seed:admin`. |
| `ADMIN_PASSWORD` | Optional | Admin password for `npm run seed:admin`. |

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create your env file:
   ```bash
   cp .env.example .env
   ```
3. Fill in the required values (MongoDB, Better Auth, URLs, etc.).
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. (Optional) Seed demo data:
   ```bash
   npm run seed
   npm run seed:admin
   ```

## Scripts

- `npm run dev` - start API with `tsx watch`
- `npm run build` - compile TypeScript
- `npm run start` - run the compiled server
- `npm run seed` - seed demo stores/categories/products/users
- `npm run seed:admin` - create/promote admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`

## Seeded Demo Accounts

- **Admin:** `ADMIN_EMAIL` / `ADMIN_PASSWORD` (from `.env`, created by `npm run seed:admin`)
- **Manager:** `manager1@greenbasket.test` / `Manager@123`
- **Manager:** `manager2@greenbasket.test` / `Manager@123`
- **Manager:** `manager3@greenbasket.test` / `Manager@123`
- **Customer:** `customer@greenbasket.test` / `Customer@123`

## Deployment Notes

- Deploy the client and server as separate projects (e.g., Vercel).
- Set `CLIENT_URL` to the deployed client URL and keep CORS restricted to that origin.
- Set `BETTER_AUTH_URL` to the deployed client URL used by auth flows.
- Configure the Google OAuth redirect URI to match the Better Auth callback: `https://<your-client-domain>/api/auth/callback/google`.
- Stripe webhook endpoint: `https://<your-server-domain>/api/payments/webhook`.
- Stripe webhook events:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `checkout.session.expired`
- The webhook route uses raw body verification (`express.raw`) before JSON parsing; keep this order in deployment.
- Use USD prices and Stripe test mode for assignment/demo.

## License

This project is part of the GreenBasket portfolio project.
