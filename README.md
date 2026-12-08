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
3. Add the Supabase URL and anon key to environment variables.
4. Configure Supabase Auth and secure admin policies before enabling admin writes.
5. Run npm install and npm run dev.

Replace all sample products, prices, photos, stock and dimensions with verified DARIS data before launch. Delivery rates are intentionally not guessed. The checkout and admin routes are currently foundations and must be connected to secure server-side persistence before accepting real orders.

This is the independent DARIS project, not Beardy Wood.