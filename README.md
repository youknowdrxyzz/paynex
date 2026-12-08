# PAYNEX — Payment Gateway Sandbox

Starter project for a **sandbox-only** payment platform with a Material You-inspired merchant dashboard.

## Included
- `apps/web`: Next.js + TypeScript + Material UI dashboard
- `apps/api`: Express + TypeScript sandbox API
- `database/schema.sql`: PostgreSQL starter schema
- Simulated payments only — no real funds, QRIS acquiring, bank rails, or settlement

## Requirements
- Node.js 20+
- npm 10+
- PostgreSQL 15+ (optional for this starter; the API currently uses in-memory demo data)

## Run locally

### API
```bash
cd apps/api
cp .env.example .env
npm install
npm run dev
```
API runs at `http://localhost:4000`.

### Web
```bash
cd apps/web
cp .env.example .env.local
npm install
npm run dev
```
Web runs at `http://localhost:3000`.

## Demo API
- `GET /health`
- `GET /v1/transactions`
- `POST /v1/payments`
- `POST /v1/sandbox/transactions/:id/settle`

Example:
```bash
curl -X POST http://localhost:4000/v1/payments \
  -H "Content-Type: application/json" \
  -d '{"amount":25000,"currency":"IDR","customer":{"name":"Demo Customer","email":"demo@example.com"},"description":"Test payment"}'
```

The settle endpoint changes a sandbox transaction from `pending` to `success`. This is a simulation, not a real payment.

## Important before production
This is a development starter, not a licensed payment service. Do not collect or hold customer funds with it. Real payment processing requires a contract and integration with an authorized payment provider, security review, operational controls, applicable regulatory review, and proper merchant onboarding. Never expose secret keys in browser code. Replace in-memory storage with PostgreSQL transactions, add authentication/authorization, audit logs, rate limits, idempotency, signature verification, and robust webhook retries before any real use.
