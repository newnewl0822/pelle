# Firenze Leather Atelier — QA checklist

## Local smoke test
- [ ] Run `python3 -m http.server 8000` from this folder.
- [ ] Open the home page and confirm the featured carousel and featured products load.
- [ ] Open Bags, Shoes and Clothes; confirm products and images load.
- [ ] Search by product name and material; clear the search and confirm all products return.
- [ ] Test price ascending, price descending and name sorting.
- [ ] Open a product; test color selection, detail images, lookbook, lightbox and wishlist.
- [ ] Test at desktop, tablet and mobile widths.
- [ ] Confirm browser pinch zoom works on mobile.
- [ ] Open `admin.html`; verify sign-in, product load, save and Excel export with an authorized account.

## Before production release
- [ ] Verify Supabase RLS and admin-only write policies.
- [ ] Confirm no service-role / secret key is present in deployable files.
- [ ] Confirm store address, opening hours and all material/origin/craft claims.
- [ ] Confirm all image files exist and return successfully on the deployed domain.
- [ ] Deploy only after preview approval; no production deployment is performed by this package.
