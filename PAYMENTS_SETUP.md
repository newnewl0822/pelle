# Firenze payment setup (required before live checkout)

The Stripe Checkout and webhook Edge Functions are deployed, but they do not collect payment until the store owner configures Stripe secrets.

## 1. Use Stripe test mode first
Create or access the Firenze Stripe account and enable test mode. Do not paste secret keys into source code, GitHub, or ChatGPT.

## 2. Add Supabase Edge Function secrets
In Supabase Dashboard → Project Settings → Edge Functions → Secrets, add:

- `STRIPE_SECRET_KEY` — Stripe test secret key (starts with `sk_test_` for test mode).
- `STRIPE_WEBHOOK_SECRET` — signing secret from the webhook endpoint (starts with `whsec_`).

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never expose the service-role key in browser code.

## 3. Configure Stripe webhook
Add a webhook endpoint:

`https://wockbegiiacqppntqymb.supabase.co/functions/v1/stripe-webhook`

Subscribe to:
- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

Copy the webhook signing secret into `STRIPE_WEBHOOK_SECRET`.

## 4. Test before live mode
Use Stripe test cards and verify:
- successful payment marks the order Paid / Processing;
- failed or abandoned payment does not mark the order Paid;
- customer can see only their own orders;
- admin can update fulfilment status.

Only after test-mode validation should live Stripe keys and a live webhook be configured.

## Current limitations
- Payment collection is intentionally disabled until the owner supplies Stripe account configuration.
- Shipping threshold/fee currently use demo settings: free over €200, otherwise €12.
- Shipping countries, taxes, returns policy, legal business identity and customer service contact still need owner confirmation before public sales.
