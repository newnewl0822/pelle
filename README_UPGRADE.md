# Firenze Leather Atelier — upgraded front-end package

This is a safe visual/code-organization upgrade based on the supplied project. The original pages, product rendering logic, Supabase client configuration, wishlist key, local image paths, and admin workflow have been retained.

## Run locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000.

## Structure

- `css/style.css` — original functional styles retained for compatibility.
- `css/tokens.css` — design tokens.
- `css/components.css` — premium visual layer.
- `css/responsive.css` — responsive refinements.
- `css/admin.css` — original admin styles retained.
- `js/app.js` — original product, Supabase-read, wishlist, gallery and lightbox logic retained.
- `js/admin.js` — original Supabase Auth and product-admin logic retained.
- `js/supabase-config.js` — existing project URL and publishable/anon key retained.
- `js/site-ui.js` — independent non-data visual enhancements.

## Important before deployment

1. This package has **not** been connected to or deployed against your live GitHub, Supabase or EdgeOne accounts. Test locally first.
2. Keep the Supabase publishable/anon key only in the browser. Never add a `service_role` or secret key to this folder or public GitHub repository.
3. Verify Supabase RLS policies before launch; a publishable key is public by design and is safe only with correct policies.
4. Confirm the real store address, opening hours, material claims and origin/craft claims before publishing. Placeholder/unsupported claims were softened in the homepage copy.
5. Confirm that the product images are present in `images/`. This archive includes the image files currently supplied.
6. Do not expose `admin.html` as a prominent public navigation link. Protect write operations with Supabase Auth and RLS.
7. Check the external CDN and Google Fonts network requests in your deployment environment.

## Rollback

The original ZIP should be kept unchanged. This folder is a separate upgraded copy; replacing the live deployment is a separate, deliberate step after testing.


## Additional refinement — December 2026

- Added live search on Bags, Shoes and Clothes collection pages (name, material, summary and category).
- Added price ascending/descending and alphabetical sorting without changing the database or product records.
- Added result counts and an accessible empty-search state.
- Added page descriptions and browser theme-color metadata.
- Restored browser pinch-zoom support by removing page-wide gesture cancellation.
- Preserved the existing Supabase client, product schema, wishlist key, admin workflow and local image paths.

## Verification still required

This archive has been checked for source-level JavaScript syntax and local asset references. It has not been authenticated against the live Supabase project, tested with the administrator account, or deployed to EdgeOne. Complete the manual checklist in `QA_CHECKLIST.md` before release.

- Replaced unverified leather-origin, dyeing and tanning-cycle statements with neutral product-specific wording pending factual confirmation.
- Removed the internal-facing “Brand-Free Layout” footer label and clarified the visit-by-appointment wording without inventing an address or opening hours.
