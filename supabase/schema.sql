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


-- Admin authorization helper. SECURITY DEFINER avoids recursive RLS evaluation.
create or replace function public.is_daris_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.admin_users where user_id=auth.uid()); $$;

create policy "admins manage categories" on public.categories for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage products" on public.products for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage product images" on public.product_images for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage variants" on public.product_variants for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage orders" on public.orders for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage order items" on public.order_items for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage delivery rates" on public.delivery_rates for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage landing campaigns" on public.landing_campaigns for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins manage order history" on public.order_status_history for all using (public.is_daris_admin()) with check (public.is_daris_admin());
create policy "admins read own admin role" on public.admin_users for select using (user_id=auth.uid() or public.is_daris_admin());
create policy "admins manage own profile" on public.admin_users for all using (public.is_daris_admin()) with check (public.is_daris_admin());

create policy "public read variants of published products" on public.product_variants for select using (exists(select 1 from public.products p where p.id=product_id and p.is_published=true));

-- Atomic guest order creation: product price and delivery rate are read from the database,
-- never trusted from browser input. Missing confirmed delivery rate creates a quote request.
create or replace function public.create_guest_order(
  p_customer_name text, p_phone text, p_wilaya text, p_commune text,
  p_address text, p_notes text, p_product_slug text, p_quantity integer,
  p_delivery_method text default 'home'
) returns text language plpgsql security definer set search_path=public
as $$
declare v_product public.products%rowtype; v_delivery integer; v_order_number text; v_order_id uuid; v_subtotal integer;
begin
  if length(trim(coalesce(p_customer_name,''))) < 2 then raise exception 'INVALID_NAME'; end if;
  if trim(coalesce(p_phone,'')) !~ '^(0)(5|6|7)[0-9]{8}$' then raise exception 'INVALID_PHONE'; end if;
  if length(trim(coalesce(p_wilaya,''))) < 2 or length(trim(coalesce(p_commune,''))) < 2 then raise exception 'INVALID_ADDRESS'; end if;
  if p_delivery_method='home' and length(trim(coalesce(p_address,''))) < 3 then raise exception 'INVALID_ADDRESS'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then raise exception 'INVALID_QUANTITY'; end if;
  if p_delivery_method not in ('home','stopdesk') then raise exception 'INVALID_DELIVERY_METHOD'; end if;
  select * into v_product from public.products where slug=p_product_slug and is_published=true for update;
  if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
  if v_product.stock < p_quantity then raise exception 'INSUFFICIENT_STOCK'; end if;
  v_subtotal := v_product.price_dzd * p_quantity;
  select price_dzd into v_delivery from public.delivery_rates where wilaya_name=trim(p_wilaya) and delivery_method=p_delivery_method and active=true and is_confirmed=true limit 1;
  v_order_number := 'DAR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.orders(order_number,customer_name,phone,wilaya,commune,address,delivery_method,subtotal_dzd,delivery_dzd,total_dzd,status,notes)
  values(v_order_number,trim(p_customer_name),trim(p_phone),trim(p_wilaya),trim(p_commune),nullif(trim(coalesce(p_address,'')),''),p_delivery_method,v_subtotal,v_delivery,case when v_delivery is null then null else v_subtotal+v_delivery end,case when v_delivery is null then 'needs_delivery_quote' else 'pending' end,nullif(trim(coalesce(p_notes,'')),''))
  returning id into v_order_id;
  insert into public.order_items(order_id,product_id,product_name,quantity,unit_price_dzd)
  values(v_order_id,v_product.id,v_product.name,p_quantity,v_product.price_dzd);
  update public.products set stock=stock-p_quantity,updated_at=now() where id=v_product.id;
  return v_order_number;
end; $$;
revoke all on function public.create_guest_order(text,text,text,text,text,text,text,integer,text) from public;
grant execute on function public.create_guest_order(text,text,text,text,text,text,text,integer,text) to anon, authenticated;
