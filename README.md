# DARIS FURNITURE

Independent premium furniture storefront for Algeria, based on the supplied editorial desktop and mobile furniture references.

- Responsive storefront, product catalogue and shareable product pages
- Warm cream / black / taupe / walnut visual system
- DZD price display and guest-first checkout entry
- Supabase schema foundation for products, images, variants, orders, delivery rates and admins
- Separate admin route reserved for secure authenticated operations

## Setup
1. Copy .env.example to .env.local.
2. Create a Supabase project and run supabase/schema.sql.
3. Add the Supabase URL and publishable key to environment variables, plus a server-only DATABASE_URL for direct Postgres transactions.
4. Configure Supabase Auth and secure admin policies before enabling admin writes.
5. Run npm install and npm run dev.

Replace all sample products, prices, photos, stock and dimensions with verified DARIS data before launch. Delivery rates are intentionally not guessed. The checkout and admin routes are currently foundations and must be connected to secure server-side persistence before accepting real orders.

This is the independent DARIS project, not Beardy Wood.

## First admin account
1. Create the first user in Supabase Authentication.
2. Copy that user's UUID.
3. In Supabase SQL Editor, run:
   INSERT INTO public.admin_users (user_id, role) VALUES ('YOUR-AUTH-USER-UUID', 'owner');
4. Set the Supabase project URL and anon key in the deployment environment.
5. Open /admin/login and sign in with that Auth account.

The service-role key is not required by the current browser/server-session flow and must never be committed to GitHub. Keep delivery rates inactive until the source tariff has been checked with the carrier.
