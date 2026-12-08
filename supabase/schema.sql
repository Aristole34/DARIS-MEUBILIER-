-- DARIS initial database schema. Apply in Supabase SQL Editor.
create table if not exists public.categories (id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null, created_at timestamptz default now());
create table if not exists public.products (id uuid primary key default gen_random_uuid(), category_id uuid references public.categories(id), name text not null, slug text unique not null, description text default '', price_dzd integer not null check(price_dzd >= 0), compare_at_price_dzd integer check(compare_at_price_dzd >= 0), sku text unique, stock integer not null default 0 check(stock >= 0), is_published boolean not null default false, featured boolean not null default false, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists public.product_images (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade, image_url text not null, alt text default '', sort_order integer not null default 0);
create table if not exists public.product_variants (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade, label text not null, value text not null, extra_price_dzd integer not null default 0, stock integer not null default 0);
create table if not exists public.orders (id uuid primary key default gen_random_uuid(), order_number text unique not null, customer_name text not null, phone text not null, wilaya text not null, commune text not null, address text, delivery_method text not null default 'home', subtotal_dzd integer not null, delivery_dzd integer, total_dzd integer, status text not null default 'pending', notes text, created_at timestamptz default now());
create table if not exists public.order_items (id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade, product_id uuid references public.products(id), product_name text not null, quantity integer not null check(quantity > 0), unit_price_dzd integer not null check(unit_price_dzd >= 0));
create table if not exists public.delivery_rates (id uuid primary key default gen_random_uuid(), wilaya_code text not null, wilaya_name text not null, delivery_method text not null, price_dzd integer not null check(price_dzd >= 0), is_confirmed boolean not null default false, source text, verified_at timestamptz, active boolean not null default false, unique(wilaya_code,delivery_method));
create table if not exists public.admin_users (user_id uuid primary key references auth.users(id) on delete cascade, role text not null default 'admin', created_at timestamptz default now());
create table if not exists public.landing_campaigns (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade, slug text unique not null, title text, is_active boolean not null default true, created_at timestamptz default now());
create table if not exists public.order_status_history (id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade, status text not null, note text, changed_at timestamptz default now());
alter table public.categories enable row level security; alter table public.products enable row level security; alter table public.product_images enable row level security; alter table public.product_variants enable row level security; alter table public.orders enable row level security; alter table public.order_items enable row level security; alter table public.delivery_rates enable row level security; alter table public.admin_users enable row level security; alter table public.landing_campaigns enable row level security; alter table public.order_status_history enable row level security;
create policy "public read categories" on public.categories for select using (true);
create policy "public read published products" on public.products for select using (is_published = true);
create policy "public read images" on public.product_images for select using (exists(select 1 from public.products p where p.id=product_id and p.is_published=true));
create policy "public read active confirmed delivery rates" on public.delivery_rates for select using (active=true and is_confirmed=true);
-- Add secure admin write policies and a validated server-side order RPC before production. Never expose service-role keys in browser code.


-- Keep authorization helper outside exposed API schemas.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create or replace function private.is_daris_admin()
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.admin_users where user_id=(select auth.uid())); $$;
revoke all on function private.is_daris_admin() from public;
grant execute on function private.is_daris_admin() to authenticated;

create policy "admins manage categories" on public.categories for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage products" on public.products for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage product images" on public.product_images for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage variants" on public.product_variants for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage orders" on public.orders for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage order items" on public.order_items for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage delivery rates" on public.delivery_rates for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage landing campaigns" on public.landing_campaigns for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins manage order history" on public.order_status_history for all to authenticated using (private.is_daris_admin()) with check (private.is_daris_admin());
create policy "admins read own admin role" on public.admin_users for select to authenticated using (user_id=(select auth.uid()));

create policy "public read variants of published products" on public.product_variants for select to anon, authenticated using (exists(select 1 from public.products p where p.id=product_id and p.is_published=true));

-- Explicit grants are required for newly created public tables on current Supabase projects.
grant usage on schema public to anon, authenticated;
grant select on public.categories,public.products,public.product_images,public.product_variants,public.delivery_rates to anon,authenticated;
grant select,insert,update,delete on public.categories,public.products,public.product_images,public.product_variants,public.delivery_rates,public.landing_campaigns to authenticated;
grant select,update on public.orders to authenticated;
grant select,insert,update,delete on public.order_items to authenticated;
grant select,insert on public.order_status_history to authenticated;
grant select on public.admin_users to authenticated;
