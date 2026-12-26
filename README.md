# Inventory Management

Combined app from `inventory_management_backend` (Express/Mongoose auth + product CRUD) and
`inventory-management-frontend-project` (React catalog, cart, sales, localStorage), rebuilt as one
deployable app: static frontend + Vercel serverless API + private Vercel Blob state (CAS writes).

**Live:** https://inventory-management-abishek-16.vercel.app

## Features
- Register / login (hashed passwords, signed tokens, per-user data)
- Products: add, edit, delete, search, category, price, stock quantity
- Stock +1 / -1 adjust, low-stock highlighting
- Cart and checkout that records a sale and reduces stock atomically
- Sales history and dashboard stats (stock value, revenue, low stock)

## API
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`
- `GET/POST /api/v1/products`, `GET/PUT/DELETE /api/v1/products/:id`
- `POST /api/v1/products/:id/stock` `{delta}`
- `GET/POST /api/v1/sales`, `GET /api/v1/stats`, `GET /api/v1/health`

## Run / test
```sh
npm test
node scripts/smoke.mjs https://inventory-management-abishek-16.vercel.app
```
Env: `JWT_SECRET` required; `BLOB_READ_WRITE_TOKEN`/`BLOB_STORE_ID` for Vercel Blob persistence
(local fallback is a JSON file). See `.env.example`.
