# DARIS build roadmap

## Phase 1 — storefront foundation
- [x] Independent DARIS repository and brand identity
- [x] Responsive editorial home page
- [x] Catalogue and shareable product routes
- [x] DZD display and mobile layout
- [x] Initial Supabase schema
- [ ] Replace sample catalogue, photography and prices with approved DARIS data

## Phase 2 — production commerce
- [ ] Connect Supabase and apply migrations
- [ ] Server-side order creation using authoritative database prices
- [ ] Validate Algerian phone, wilaya and commune
- [ ] Use active, verified delivery_rates only; never guess a delivery fee
- [ ] Add stock checks and duplicate-submission protection
- [ ] Persist order confirmation and send notification

## Phase 3 — secure admin
- [ ] Supabase Auth and admin_users role checks
- [ ] RLS-protected product CRUD, images, variants and inventory
- [ ] Order management and status history
- [ ] Delivery-rate editor with source and verification date
- [ ] Campaign URL generator and analytics events

## Phase 4 — launch QA
- [ ] Test all buttons and loading, empty, success and error states
- [ ] Desktop/mobile accessibility and performance checks
- [ ] Metadata, sitemap and production domain
- [ ] Configure Vercel environment variables

Demo catalogue data is not confirmed stock, actual customer reviews, verified delivery pricing or customer counts.
