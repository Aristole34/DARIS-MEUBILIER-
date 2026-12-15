"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/admin/login");

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !admin) redirect("/admin/login?error=not-admin");

  return { supabase, user, admin };
}

function refreshStore(slug?: string) {
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/boutique");
  if (slug) {
    revalidatePath("/p/" + slug);
    revalidatePath("/produit/" + slug);
  }
}

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/admin/login?error=credentials");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=credentials");
  }

  const { data: admin } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!admin) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=not-admin");
  }

  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function createProduct(formData: FormData) {
  const { supabase } = await requireAdmin();

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const description = String(formData.get("description") || "").trim();
  const short_description = String(formData.get("short_description") || "").trim();
  const category_id = String(formData.get("category_id") || "").trim() || null;
  const price = Number(formData.get("price_dzd"));
  const stock = Number(formData.get("stock") || 0);
  const imageUrls = String(formData.get("image_urls") || "")
    .split(/[\n,]+/)
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 12);
  const uploadedFiles = formData
    .getAll("product_images")
    .filter((value): value is File => value instanceof File && value.size > 0);
  const colors = String(formData.get("colors") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 12);
  const material = String(formData.get("material") || "").trim();
  const dimensions = String(formData.get("dimensions") || "").trim();
  const landingTitle = String(formData.get("landing_title") || name).trim();
  const landingSubtitle = String(formData.get("landing_subtitle") || short_description).trim();
  const landingCta = String(formData.get("landing_cta") || "Commander maintenant").trim();

  if (
    !name ||
    !slug ||
    !Number.isSafeInteger(price) ||
    price < 0 ||
    !Number.isSafeInteger(stock) ||
    stock < 0 ||
    imageUrls.some((url) => !/^https?:\/\//i.test(url)) ||
    uploadedFiles.some((file) => !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024)
  ) {
    redirect("/admin?section=new-product&error=product");
  }

  const { data: product, error: productError } = await supabase
    .from("products")
    .insert({
      name,
      slug,
      description,
      short_description,
      category_id,
      price,
      price_dzd: price,
      stock,
      stock_quantity: stock,
      is_published: false,
      status: "draft",
      specifications: { colors, material, dimensions },
    })
    .select("id")
    .single();

  if (productError || !product) {
    redirect("/admin?section=new-product&error=save");
  }

  const uploadedPaths: string[] = [];
  const uploadedUrls: string[] = [];

  for (const file of uploadedFiles) {
    const extension =
      (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = product.id + "/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await supabase.storage
      .from("daris-products")
      .upload(path, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      if (uploadedPaths.length) {
        await supabase.storage.from("daris-products").remove(uploadedPaths);
      }
      await supabase.from("products").delete().eq("id", product.id);
      redirect("/admin?section=new-product&error=upload");
    }

    uploadedPaths.push(path);
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    uploadedUrls.push(publicFile.publicUrl);
  }

  const allImageUrls = [...uploadedUrls, ...imageUrls].slice(0, 12);
  const imageRows = allImageUrls.map((url, index) => ({
    product_id: product.id,
    image_url: url,
    alt_text: name + " image " + (index + 1),
    alt: name,
    sort_order: index,
    is_primary: index === 0,
  }));

  if (imageRows.length) {
    const { error: imageError } = await supabase.from("product_images").insert(imageRows);
    if (imageError) {
      if (uploadedPaths.length) {
        await supabase.storage.from("daris-products").remove(uploadedPaths);
      }
      await supabase.from("products").delete().eq("id", product.id);
      redirect("/admin?section=new-product&error=image");
    }
  }

  const { error: landingError } = await supabase.from("landing_campaigns").insert({
    product_id: product.id,
    slug,
    title: landingTitle || name,
    subtitle: landingSubtitle,
    description,
    cta_text: landingCta,
    is_active: true,
  });

  if (landingError) {
    refreshStore(slug);
    redirect("/admin?section=catalogue&error=landing");
  }

  refreshStore(slug);
  redirect("/admin?section=catalogue&saved=1");
}

export async function updateLandingPage(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const subtitle = String(formData.get("subtitle") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const cta_text = String(formData.get("cta_text") || "Commander maintenant").trim();
  const accent_color = String(formData.get("accent_color") || "#b99b79").trim();
  const is_active = formData.get("is_active") === "on";

  if (!id || !title || !/^#[0-9a-fA-F]{6}$/.test(accent_color)) {
    redirect("/admin?section=landings&error=landing");
  }

  const { data, error } = await supabase
    .from("landing_campaigns")
    .update({
      title,
      subtitle,
      description,
      cta_text,
      accent_color,
      is_active,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id, slug")
    .single();

  if (error || !data) redirect("/admin?section=landings&error=landing");

  refreshStore(data.slug);
  redirect("/admin?section=landings&saved=1");
}

export async function setProductPublished(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const next = String(formData.get("next") || "false") === "true";

  if (!id) redirect("/admin?section=catalogue&error=update");

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id,slug,price_dzd,product_images(id)")
    .eq("id", id)
    .maybeSingle();

  if (productError || !product) redirect("/admin?section=catalogue&error=update");
  if (next && (Number(product.price_dzd) <= 0 || !product.product_images?.length)) {
    redirect("/admin?section=catalogue&error=publish-requires-image");
  }

  const { data, error } = await supabase
    .from("products")
    .update({
      is_published: next,
      status: next ? "published" : "draft",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id, slug")
    .single();

  if (error || !data) redirect("/admin?section=catalogue&error=update");

  refreshStore(data.slug);
  redirect("/admin?section=catalogue&saved=1");
}

export async function updateOrderStatus(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const status = String(formData.get("status") || "pending");
  const allowed = [
    "pending",
    "confirmed",
    "preparing",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
    "needs_delivery_quote",
  ];

  if (!id || !allowed.includes(status)) {
    redirect("/admin?section=orders&error=status");
  }

  const { data: currentOrder, error: currentError } = await supabase
    .from("orders")
    .select("id,status,delivery_dzd")
    .eq("id", id)
    .maybeSingle();

  if (currentError || !currentOrder) redirect("/admin?section=orders&error=update");
  if (currentOrder.status === status) {
    refreshStore();
    redirect("/admin?section=orders&saved=1");
  }
  if (["confirmed", "preparing", "processing", "shipped", "delivered"].includes(status) && currentOrder.delivery_dzd === null) {
    redirect("/admin?section=orders&error=delivery-not-confirmed");
  }

  const { data: order, error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .single();

  if (error || !order) redirect("/admin?section=orders&error=update");

  const { error: historyError } = await supabase
    .from("order_status_history")
    .insert({ order_id: id, status });

  if (historyError) {
    await supabase.from("orders").update({
      status: currentOrder.status,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    redirect("/admin?section=orders&error=history");
  }

  refreshStore();
  redirect("/admin?section=orders&saved=1");
}

export async function saveOrderDeliveryQuote(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const delivery_dzd = Number(formData.get("delivery_dzd"));

  if (!id || !Number.isSafeInteger(delivery_dzd) || delivery_dzd < 0) {
    redirect("/admin?section=orders&error=delivery-quote");
  }

  const { data: order, error: readError } = await supabase
    .from("orders")
    .select("id,subtotal_dzd,subtotal")
    .eq("id", id)
    .maybeSingle();

  if (readError || !order) redirect("/admin?section=orders&error=delivery-quote");
  const subtotal = Number(order.subtotal_dzd ?? order.subtotal ?? 0);
  const total = subtotal + delivery_dzd;
  if (!Number.isSafeInteger(total)) redirect("/admin?section=orders&error=delivery-quote");

  const { error } = await supabase.from("orders").update({
    delivery_dzd,
    delivery_price: delivery_dzd,
    total_dzd: total,
    total,
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) redirect("/admin?section=orders&error=delivery-quote");
  refreshStore();
  redirect("/admin?section=orders&saved=delivery-quote");
}

export async function saveDeliveryRate(formData: FormData) {
  const { supabase } = await requireAdmin();
  const wilaya_code = String(formData.get("wilaya_code") || "").trim();
  const wilaya_name = String(formData.get("wilaya_name") || "").trim();
  const delivery_method = String(formData.get("delivery_method") || "home");
  const price_dzd = Number(formData.get("price_dzd"));
  const source = String(formData.get("source") || "").trim();
  const is_confirmed = formData.get("is_confirmed") === "on";

  if (
    !wilaya_code ||
    !wilaya_name ||
    !source ||
    !Number.isSafeInteger(price_dzd) ||
    price_dzd < 0 ||
    !["home", "stopdesk"].includes(delivery_method)
  ) {
    redirect("/admin?section=delivery&error=delivery");
  }

  const { data, error } = await supabase
    .from("delivery_rates")
    .upsert(
      {
        wilaya_code,
        wilaya_name,
        delivery_method,
        price_dzd,
        source,
        is_confirmed,
        verified_at: is_confirmed ? new Date().toISOString() : null,
        active: is_confirmed,
      },
      { onConflict: "wilaya_code,delivery_method" },
    )
    .select("id")
    .single();

  if (error || !data) redirect("/admin?section=delivery&error=delivery");

  refreshStore();
  redirect("/admin?section=delivery&saved=1");
}

export async function updateProduct(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const price_dzd = Number(formData.get("price_dzd"));
  const stock = Number(formData.get("stock"));
  const shortValue = formData.get("short_description");
  const descriptionValue = formData.get("description");

  if (
    !id ||
    !name ||
    !Number.isSafeInteger(price_dzd) ||
    price_dzd < 0 ||
    !Number.isSafeInteger(stock) ||
    stock < 0
  ) {
    redirect("/admin?section=catalogue&error=product");
  }

  const changes: Record<string, unknown> = {
    name,
    price: price_dzd,
    price_dzd,
    stock,
    stock_quantity: stock,
    updated_at: new Date().toISOString(),
  };

  if (shortValue !== null) changes.short_description = String(shortValue).trim();
  if (descriptionValue !== null) changes.description = String(descriptionValue).trim();

  const { data, error } = await supabase
    .from("products")
    .update(changes)
    .eq("id", id)
    .select("id, slug")
    .single();

  if (error || !data) redirect("/admin?section=catalogue&error=update");

  refreshStore(data.slug);
  redirect("/admin?section=catalogue&saved=1");
}

export async function editProduct(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const price_dzd = Number(formData.get("price_dzd"));
  const stock = Number(formData.get("stock"));
  const category_id = String(formData.get("category_id") || "").trim() || null;
  const short_description = String(formData.get("short_description") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const landing_title = String(formData.get("landing_title") || name).trim();
  const landing_subtitle = String(formData.get("landing_subtitle") || "").trim();
  const landing_description = String(formData.get("landing_description") || description).trim();
  const landing_cta = String(formData.get("landing_cta") || "Commander maintenant").trim();
  const accent_color = String(formData.get("accent_color") || "#75834a").trim();
  const imageUrls = String(formData.get("image_urls") || "")
    .split(/[\n,]+/).map((value) => value.trim()).filter(Boolean).slice(0, 12);
  const uploadedFiles = formData.getAll("product_images")
    .filter((value): value is File => value instanceof File && value.size > 0);

  if (
    !id || !name || !Number.isSafeInteger(price_dzd) || price_dzd < 0 ||
    !Number.isSafeInteger(stock) || stock < 0 ||
    !/^#[0-9a-fA-F]{6}$/.test(accent_color) ||
    imageUrls.some((url) => !/^https?:\/\//i.test(url)) ||
    uploadedFiles.some((file) => !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024)
  ) redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=product");

  const { data: product, error: productError } = await supabase
    .from("products")
    .update({
      name, price: price_dzd, price_dzd, stock, stock_quantity: stock,
      category_id, short_description, description, updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id,slug")
    .single();

  if (productError || !product) {
    redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=update");
  }

  const uploadedPaths: string[] = [];
  const newImageUrls: string[] = [];
  for (const file of uploadedFiles) {
    const extension = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = id + "/" + crypto.randomUUID() + "." + extension;
    const { error } = await supabase.storage.from("daris-products")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (error) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=upload");
    }
    uploadedPaths.push(path);
    const { data } = supabase.storage.from("daris-products").getPublicUrl(path);
    newImageUrls.push(data.publicUrl);
  }

  const { data: landing, error: landingError } = await supabase
    .from("landing_campaigns")
    .upsert({
      product_id: id, slug: product.slug, title: landing_title,
      subtitle: landing_subtitle, description: landing_description,
      cta_text: landing_cta, accent_color, is_active: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "product_id" })
    .select("id")
    .single();

  if (landingError || !landing) {
    if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
    redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=landing");
  }

  const allUrls = [...imageUrls, ...newImageUrls];
  if (allUrls.length) {
    const { data: lastImage } = await supabase.from("product_images")
      .select("sort_order").eq("product_id", id)
      .order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const start = (lastImage?.sort_order ?? -1) + 1;
    const rows = allUrls.map((url, index) => ({
      product_id: id,
      storage_path: index >= imageUrls.length ? uploadedPaths[index - imageUrls.length] : null,
      image_url: url,
      alt_text: name + " — photo " + (start + index + 1),
      alt: name,
      sort_order: start + index,
      is_primary: start + index === 0,
    }));
    const { error: imageError } = await supabase.from("product_images").insert(rows);
    if (imageError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=image");
    }
  }

  refreshStore(product.slug);
  redirect("/admin?section=catalogue&saved=1");
}

export async function deleteOrder(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  if (!id) redirect("/admin?section=orders&error=order");
  const { error: itemsError } = await supabase.from("order_items").delete().eq("order_id", id);
  if (itemsError) redirect("/admin?section=orders&error=delete");
  const { error: historyError } = await supabase.from("order_status_history").delete().eq("order_id", id);
  if (historyError) redirect("/admin?section=orders&error=delete");
  const { data, error } = await supabase.from("orders").delete().eq("id", id).select("id").single();
  if (error || !data) redirect("/admin?section=orders&error=delete");
  refreshStore();
  redirect("/admin?section=orders&saved=deleted");
}

export async function deleteProduct(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  if (!id) redirect("/admin?section=catalogue&error=product-delete");

  const { data: images, error: readError } = await supabase.from("product_images")
    .select("storage_path").eq("product_id", id);
  if (readError) redirect("/admin?section=catalogue&error=product-delete");

  const { error: imageError } = await supabase.from("product_images").delete().eq("product_id", id);
  if (imageError) redirect("/admin?section=catalogue&error=product-delete");
  const { error: landingError } = await supabase.from("landing_campaigns").delete().eq("product_id", id);
  if (landingError) redirect("/admin?section=catalogue&error=product-delete");
  const { data, error } = await supabase.from("products").delete().eq("id", id).select("id").single();
  if (error || !data) redirect("/admin?section=catalogue&error=product-delete");

  const paths = (images || []).map((image) => image.storage_path).filter(Boolean);
  if (paths.length) await supabase.storage.from("daris-products").remove(paths);
  refreshStore();
  redirect("/admin?section=catalogue&saved=product-deleted");
}

// Admin product editor restoration verified in the main branch.
