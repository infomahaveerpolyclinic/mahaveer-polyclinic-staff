# Mahaveer Staff Portal — Refreshment POS and UI Update

## What changed
- Staff refreshment counter is a selling-only POS. Staff cannot add or edit catalog products from this page.
- Left catalog: product photos, name, price, live server stock, search, Add to bill and native drag-and-drop.
- Right bill: drag-and-drop target, item quantities (+/−/direct input), remove items, live total, clear bill, cash or UPI selection, UPI transaction reference and checkout confirmation.
- Checkout calls the existing authenticated `POST /refreshments/sales` API with items, payment method, transaction reference, expected total and an idempotency key. A successful response containing a sale ID clears the bill and invokes refresh so stock reloads.
- API errors do not clear the bill. 409 conflict triggers reload and an error message.
- Staff login is moved upward. Password visibility button is positioned inside the input on the right.
- Patient directory search and sidebar search styling refreshed.

## Deploy
1. This is Vite/React source code. **Do not deploy an earlier dist directory**. It has intentionally been removed to prevent deploying outdated assets.
2. Use Node.js compatible with package.json, run `npm ci`, then `npm run build`.
3. Deploy through your existing Vercel/host build pipeline and set the existing `VITE_API_URL` or `/api` proxy configuration as appropriate.
4. Backend must provide the existing authenticated `/refreshments` and `/refreshments/sales` endpoints and enforce stock, permissions, idempotency, and transaction database commits. This package contains frontend only.

## Validation status
Static source inspections completed. The build was **not executed** because the required Vite npm package was unavailable to install in this environment. No hosted checkout or database write was performed. Verify a cash and UPI checkout in a safe staging environment before production deployment, including database persistence, inventory reduction, duplicate-submission protection and UPI reconciliation.
