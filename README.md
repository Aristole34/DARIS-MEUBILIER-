# DARIS FURNITURE
Standalone Next.js 15 + React 19 furniture storefront and admin dashboard, connected to a dedicated Supabase project.

## Connected services
- GitHub: Aristole34/DARIS-MEUBILIER-
- Supabase project: daris-furniture
- Project reference: itlcnifjrwmeenhihltm
- Supabase URL: https://itlcnifjrwmeenhihltm.supabase.co
- Storage bucket: daris-products

## Implemented
- Responsive editorial storefront and category browsing.
- Individual product landing pages.
- Product and image catalogue backed by Supabase.
- Admin email/password authentication.
- Product create, edit, publish/unpublish and stock controls.
- Orders dashboard and status management.
- Delivery-rate management; only confirmed active rates are used for totals.
- Atomic server-side order submission RPC with stock validation and decrement.
- Row Level Security and a private admin authorization helper.

## Configure
Copy .env.example to .env.local and set the Supabase URL and publishable key. Install with npm install and run npm run dev.

## First administrator
1. Create the owner account in Supabase Authentication.
2. In Supabase SQL Editor run the following, replacing the email:
   INSERT INTO public.admin_users(user_id,role)
   SELECT id,'admin' FROM auth.users WHERE email='YOUR_ADMIN_EMAIL'
   ON CONFLICT(user_id) DO UPDATE SET role='admin';
3. Sign in at /admin/login.

## Products and media
Add products from the admin panel. Upload product photos to the public daris-products bucket and store each public URL in product_images.image_url. Products begin unpublished; publish only after verifying their actual price, stock and description.

## Delivery rates
Enter the current DHD rates in the admin dashboard and mark a rate confirmed only after verifying it with the carrier. Unknown rates trigger a delivery quote rather than an invented amount.

## Deployment
Import the GitHub repository into Vercel and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Never expose a service-role or secret key in browser code. The order action uses the Supabase RPC and does not require a direct database password.

## Before launch
Add real catalogue data, verified delivery rates, store contact details, privacy/returns policies, and test an order end-to-end. The repository has not yet been confirmed as deployed to a public production domain.
