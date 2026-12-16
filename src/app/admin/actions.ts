"use server";
import {redirect} from "next/navigation";import {createClient} from "@/lib/supabase/server";
async function requireAdmin(){const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/admin/login");const {data:admin}=await supabase.from("admin_users").select("role").eq("user_id",user.id).maybeSingle();if(!admin)redirect("/admin/login?error=not-admin");return {supabase,user};}
export async function signIn(formData:FormData){const supabase=await createClient();const email=String(formData.get("email")||"").trim();const password=String(formData.get("password")||"");const {error}=await supabase.auth.signInWithPassword({email,password});if(error)redirect("/admin/login?error=credentials");const {data:{user}}=await supabase.auth.getUser();if(!user){await supabase.auth.signOut();redirect("/admin/login?error=credentials")}const {data:admin}=await supabase.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();if(!admin){await supabase.auth.signOut();redirect("/admin/login?error=not-admin")}redirect("/admin");}
export async function signOut(){const supabase=await createClient();await supabase.auth.signOut();redirect("/admin/login");}
export async function createProduct(formData: FormData) {
  const { supabase } = await requireAdmin();
  const name = String(formData.get("name") || "").trim();
  const slugSource = String(formData.get("slug") || "").trim() || name;
  const baseSlug = slugSource.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  let slug = baseSlug;
  const description = String(formData.get("description") || "").trim();
  const short_description = String(formData.get("short_description") || "").trim();
  const category_id = String(formData.get("category_id") || "").trim() || null;
  const price = Number(formData.get("price_dzd"));
  const stock = Number(formData.get("stock") || 0);
  const imageUrls = String(formData.get("image_urls") || "")
    .split(/[\\n,]+/).map(value => value.trim()).filter(Boolean).slice(0, 12);
  const uploadedFiles = formData.getAll("product_images")
    .filter((value): value is File => value instanceof File && value.size > 0).slice(0, 12);
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  if (uploadedFiles.some(file => !allowedTypes.includes(file.type) || file.size > 8 * 1024 * 1024)) {
    redirect("/admin?section=new-product&error=invalid-image");
  }
  const colors = String(formData.get("colors") || "").split(",").map(value => value.trim()).filter(Boolean).slice(0, 12);
  const material = String(formData.get("material") || "").trim();
  const dimensions = String(formData.get("dimensions") || "").trim();
  const landingTitle = String(formData.get("landing_title") || name).trim();
  const landingSubtitle = String(formData.get("landing_subtitle") || short_description).trim();
  const landingCta = String(formData.get("landing_cta") || "Commander maintenant").trim();

  if (!name || !slug || !Number.isSafeInteger(price) || price < 0 ||
      !Number.isSafeInteger(stock) || stock < 0 ||
      imageUrls.some(url => !/^https?:\/\//i.test(url))) {
    redirect("/admin?error=product");
  }

  // The products INSERT trigger also creates a landing_campaigns row using this slug.
  // Reserve a slug that is free in BOTH tables before inserting the product, otherwise
  // the trigger's ON CONFLICT(slug) could reassign an existing product's landing page.
  let slugAvailable = false;
  for (let attempt = 1; attempt <= 100; attempt++) {
    const candidate = attempt === 1 ? baseSlug : baseSlug + "-" + attempt;
    const [{ data: productMatch, error: productCheckError }, { data: landingMatch, error: landingCheckError }] =
      await Promise.all([
        supabase.from("products").select("id").eq("slug", candidate).maybeSingle(),
        supabase.from("landing_campaigns").select("id").eq("slug", candidate).maybeSingle(),
      ]);
    if (productCheckError || landingCheckError) {
      const detail = [productCheckError?.message, landingCheckError?.message].filter(Boolean).join(" | ").slice(0, 400);
      redirect("/admin?section=new-product&error=slug-check&detail=" + encodeURIComponent(detail));
    }
    if (!productMatch && !landingMatch) {
      slug = candidate;
      slugAvailable = true;
      break;
    }
  }
  if (!slugAvailable) redirect("/admin?section=new-product&error=duplicate-slug");

  const { data: product, error: productError } = await supabase.from("products").insert({
    name, slug, description, short_description, category_id,
    price, price_dzd: price, stock, stock_quantity: stock,
    is_published: false, status: "draft",
    featured: formData.get("featured") === "on",
    specifications: { colors, material, dimensions },
  }).select("id").single();
  if (productError || !product) {
    const detail = productError
      ? [productError.message, productError.details, productError.hint].filter(Boolean).join(" | ").slice(0, 450)
      : "La base de données n’a retourné aucun identifiant produit.";
    redirect("/admin?section=new-product&error=product-save&code=" +
      encodeURIComponent(productError?.code || "NO_PRODUCT") + "&detail=" + encodeURIComponent(detail));
  }

  const uploadedPaths: string[] = [];
  const imageRows: { image_url: string; storage_path: string | null; sort_order: number; is_primary: boolean; alt_text: string; alt: string; product_id: string }[] =
    imageUrls.map((image_url, index) => ({
      product_id: product.id, storage_path: null, image_url,
      alt_text: name + " image " + (index + 1), alt: name,
      sort_order: index, is_primary: index === 0,
    }));

  for (const file of uploadedFiles) {
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = product.id + "/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await supabase.storage.from("daris-products")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      await supabase.from("products").delete().eq("id", product.id);
      const detail = uploadError.message.slice(0, 350);
      redirect("/admin?section=new-product&error=upload&detail=" + encodeURIComponent(detail));
    }
    uploadedPaths.push(path);
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    imageRows.push({
      product_id: product.id, storage_path: path, image_url: publicFile.publicUrl,
      alt_text: name + " image " + (imageRows.length + 1), alt: name,
      sort_order: imageRows.length, is_primary: imageRows.length === 0,
    });
  }

  if (imageRows.length) {
    const { error: imageError } = await supabase.from("product_images").insert(imageRows);
    if (imageError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      await supabase.from("products").delete().eq("id", product.id);
      const detail = imageError.message.slice(0, 350);
      redirect("/admin?section=new-product&error=image&detail=" + encodeURIComponent(detail));
    }
  }

  // ensure_product_landing_page() already inserted this row through the DB trigger.
  // Update that row; never insert a second landing page for the same product.
  const { data: landing, error: landingError } = await supabase.from("landing_campaigns").update({
    title: landingTitle, subtitle: landingSubtitle, description,
    cta_text: landingCta, is_active: true, updated_at: new Date().toISOString(),
  }).eq("product_id", product.id).select("id").maybeSingle();
  if (landingError || !landing) {
    await supabase.from("products").delete().eq("id", product.id);
    const detail = [landingError?.message, landingError?.details, landingError?.hint]
      .filter(Boolean).join(" | ") || "Le trigger de création de la page produit n’a retourné aucune page.";
    redirect("/admin?section=new-product&error=landing-save&code=" +
      encodeURIComponent(landingError?.code || "LANDING_NOT_CREATED") + "&detail=" + encodeURIComponent(detail.slice(0, 450)));
  }
  if (imageRows.length > 0 && price > 0) {
    const { error: publishError } = await supabase.from("products").update({
      is_published: true, status: "published", updated_at: new Date().toISOString(),
    }).eq("id", product.id);
    if (publishError) {
      const detail = publishError.message.slice(0, 350);
      redirect("/admin?section=catalogue&edit=" + encodeURIComponent(product.id) +
        "&error=publish&detail=" + encodeURIComponent(detail));
    }
  }
  redirect("/admin?section=catalogue&edit=" + encodeURIComponent(product.id) + "&saved=created");
}

export async function updateLandingPage(formData:FormData){const {supabase}=await requireAdmin();const id=String(formData.get("id")||"");const title=String(formData.get("title")||"").trim();const subtitle=String(formData.get("subtitle")||"").trim();const description=String(formData.get("description")||"").trim();const cta_text=String(formData.get("cta_text")||"Commander maintenant").trim();const accent_color=String(formData.get("accent_color")||"#b99b79").trim();const is_active=formData.get("is_active")==="on";if(!id||!title||!/^#[0-9a-fA-F]{6}$/.test(accent_color))redirect("/admin?error=landing");const {error}=await supabase.from("landing_campaigns").update({title,subtitle,description,cta_text,accent_color,is_active,updated_at:new Date().toISOString()}).eq("id",id);if(error)redirect("/admin?error=landing");redirect("/admin?saved=1");}

export async function setProductPublished(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const next = String(formData.get("next") || "false") === "true";
  if (!id) redirect("/admin?section=catalogue&error=update");

  const { data: product, error: readError } = await supabase.from("products")
    .select("id,price_dzd,product_images(id)")
    .eq("id", id).maybeSingle();
  if (readError || !product) redirect("/admin?section=catalogue&error=update");
  if (next && (Number(product.price_dzd) <= 0 || !product.product_images?.length)) {
    redirect("/admin?section=catalogue&error=publish-requires-image");
  }

  const { error } = await supabase.from("products").update({
    is_published: next,
    status: next ? "published" : "draft",
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) redirect("/admin?section=catalogue&error=update");
  redirect("/admin?section=catalogue&saved=1");
}
export async function setProductFeatured(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const featured = String(formData.get("next") || "false") === "true";
  if (!id) redirect("/admin?section=catalogue&error=update");
  const { error } = await supabase.from("products").update({
    featured, updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) redirect("/admin?section=catalogue&error=update");
  redirect("/admin?section=catalogue&saved=1");
}
export async function updateOrderStatus(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const status = String(formData.get("status") || "pending");
  const allowed = ["pending", "confirmed", "preparing", "processing", "shipped", "delivered", "cancelled", "returned", "needs_delivery_quote"];
  if (!id || !allowed.includes(status)) redirect("/admin?section=orders&error=status");

  const { data: currentOrder, error: readError } = await supabase.from("orders")
    .select("id,status,delivery_dzd").eq("id", id).maybeSingle();
  if (readError || !currentOrder) redirect("/admin?section=orders&error=update");
  if (currentOrder.status === status) redirect("/admin?section=orders&saved=1");
  if (["confirmed", "preparing", "processing", "shipped", "delivered"].includes(status) && currentOrder.delivery_dzd === null) {
    redirect("/admin?section=orders&error=delivery-not-confirmed");
  }

  const { error } = await supabase.from("orders")
    .update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) redirect("/admin?section=orders&error=update");

  const { error: historyError } = await supabase.from("order_status_history")
    .insert({ order_id: id, status });
  if (historyError) {
    await supabase.from("orders").update({
      status: currentOrder.status,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    redirect("/admin?section=orders&error=history");
  }
  redirect("/admin?section=orders&saved=1");
}
export async function saveOrderDeliveryQuote(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const delivery_dzd = Number(formData.get("delivery_dzd"));
  if (!id || !Number.isSafeInteger(delivery_dzd) || delivery_dzd < 0) {
    redirect("/admin?section=orders&error=delivery-quote");
  }

  const { data: order, error: readError } = await supabase.from("orders")
    .select("id,subtotal_dzd,subtotal").eq("id", id).maybeSingle();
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
  redirect("/admin?section=orders&saved=delivery-quote");
}

export async function saveDeliveryRate(formData:FormData){const {supabase}=await requireAdmin();const wilaya_code=String(formData.get("wilaya_code")||"").trim();const wilaya_name=String(formData.get("wilaya_name")||"").trim();const delivery_method=String(formData.get("delivery_method")||"home");const price_dzd=Number(formData.get("price_dzd"));const source=String(formData.get("source")||"").trim();if(!/^\d{1,2}$/.test(wilaya_code)||Number(wilaya_code)<1||Number(wilaya_code)>69||!wilaya_name||!source||!Number.isSafeInteger(price_dzd)||price_dzd<0||!["home","stopdesk"].includes(delivery_method))redirect("/admin?error=delivery");const is_confirmed=formData.get("is_confirmed")==="on";const {error}=await supabase.from("delivery_rates").upsert({wilaya_code,wilaya_name,delivery_method,price_dzd,source,is_confirmed,verified_at:is_confirmed?new Date().toISOString():null,active:is_confirmed},{onConflict:"wilaya_code,delivery_method"});if(error)redirect("/admin?error=delivery");redirect("/admin?saved=1");}
export async function updateProduct(formData:FormData){const {supabase}=await requireAdmin();const id=String(formData.get("id")||"");const name=String(formData.get("name")||"").trim();const price_dzd=Number(formData.get("price_dzd"));const stock=Number(formData.get("stock"));const shortValue=formData.get("short_description");const descriptionValue=formData.get("description");if(!id||!name||!Number.isInteger(price_dzd)||price_dzd<0||!Number.isInteger(stock)||stock<0)redirect("/admin?error=product");const changes:any={name,price:price_dzd,price_dzd,stock,stock_quantity:stock,updated_at:new Date().toISOString()};if(shortValue!==null)changes.short_description=String(shortValue).trim();if(descriptionValue!==null)changes.description=String(descriptionValue).trim();const {error}=await supabase.from("products").update(changes).eq("id",id);if(error)redirect("/admin?error=update");redirect("/admin?saved=1");}
export async function editProduct(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const price_dzd = Number(formData.get("price_dzd"));
  const stock = Number(formData.get("stock"));
  const categoryValue = String(formData.get("category_id") || "").trim();
  const short_description = String(formData.get("short_description") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const landing_title = String(formData.get("landing_title") || name).trim();
  const landing_subtitle = String(formData.get("landing_subtitle") || "").trim();
  const landing_description = String(formData.get("landing_description") || description).trim();
  const landing_cta = String(formData.get("landing_cta") || "Commander maintenant").trim();
  const accent_color = String(formData.get("accent_color") || "#75834a").trim();
  const imageUrls = String(formData.get("image_urls") || "")
    .split(/[\n,]+/).map(value => value.trim()).filter(Boolean).slice(0, 12);
  const uploadedFiles = formData.getAll("product_images")
    .filter((value): value is File => value instanceof File && value.size > 0).slice(0, 12);

  if (!id || !name || !Number.isSafeInteger(price_dzd) || price_dzd < 0 ||
      !Number.isSafeInteger(stock) || stock < 0 ||
      !/^#[0-9a-fA-F]{6}$/.test(accent_color) ||
      imageUrls.some(url => !/^https?:\/\//i.test(url)) ||
      uploadedFiles.some(file => !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size > 8 * 1024 * 1024)) {
    redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=product");
  }

  const { error: productError } = await supabase.from("products").update({
    name, price: price_dzd, price_dzd, stock, stock_quantity: stock,
    category_id: categoryValue || null, short_description, description,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (productError) redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=update");

  const uploadedPaths: string[] = [];
  const uploadedImages: { image_url: string; storage_path: string }[] = [];
  for (const file of uploadedFiles) {
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = id + "/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await supabase.storage.from("daris-products")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=upload");
    }
    uploadedPaths.push(path);
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    uploadedImages.push({ image_url: publicFile.publicUrl, storage_path: path });
  }

  const { error: landingError } = await supabase.from("landing_campaigns").upsert({
    product_id: id, title: landing_title, subtitle: landing_subtitle,
    description: landing_description, cta_text: landing_cta,
    accent_color, is_active: true, updated_at: new Date().toISOString(),
  }, { onConflict: "product_id" });
  if (landingError) {
    if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
    redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=landing");
  }

  const imagesToInsert = [
    ...imageUrls.map(image_url => ({ image_url, storage_path: null as string | null })),
    ...uploadedImages,
  ].slice(0, 12);
  if (imagesToInsert.length) {
    const { data: existing } = await supabase.from("product_images")
      .select("sort_order").eq("product_id", id)
      .order("sort_order", { ascending: false }).limit(1);
    const startOrder = (existing?.[0]?.sort_order ?? -1) + 1;
    const rows = imagesToInsert.map((image, index) => ({
      product_id: id,
      image_url: image.image_url,
      storage_path: image.storage_path,
      alt_text: name + " image " + (startOrder + index + 1),
      alt: name,
      sort_order: startOrder + index,
      is_primary: startOrder + index === 0,
    }));
    const { error: imageError } = await supabase.from("product_images").insert(rows);
    if (imageError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      redirect("/admin?section=catalogue&edit=" + encodeURIComponent(id) + "&error=image");
    }
  }
  redirect("/admin?section=catalogue&saved=1");
}

export async function deleteOrder(formData:FormData){const {supabase}=await requireAdmin();const id=String(formData.get("id")||"").trim();if(!id)redirect("/admin?section=orders&error=order");const {error:itemsError}=await supabase.from("order_items").delete().eq("order_id",id);if(itemsError)redirect("/admin?section=orders&error=delete");const {error:historyError}=await supabase.from("order_status_history").delete().eq("order_id",id);if(historyError)redirect("/admin?section=orders&error=delete");const {error}=await supabase.from("orders").delete().eq("id",id);if(error)redirect("/admin?section=orders&error=delete");redirect("/admin?section=orders&saved=deleted");}


export async function deleteProduct(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  if (!id) redirect("/admin?section=catalogue&error=product-delete");

  const { count: orderReferences, error: orderReadError } = await supabase
    .from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
  if (orderReadError) redirect("/admin?section=catalogue&error=product-delete");
  if ((orderReferences || 0) > 0) redirect("/admin?section=catalogue&error=product-in-orders");

  const { data: images, error: imagesReadError } = await supabase
    .from("product_images").select("storage_path").eq("product_id", id);
  if (imagesReadError) redirect("/admin?section=catalogue&error=product-delete");

  const { error: imagesError } = await supabase.from("product_images").delete().eq("product_id", id);
  if (imagesError) redirect("/admin?section=catalogue&error=product-delete");
  const { error: landingError } = await supabase.from("landing_campaigns").delete().eq("product_id", id);
  if (landingError) redirect("/admin?section=catalogue&error=product-delete");
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) redirect("/admin?section=catalogue&error=product-delete");

  const paths = (images || []).map(image => image.storage_path).filter((path): path is string => Boolean(path));
  if (paths.length) {
    const { error: storageError } = await supabase.storage.from("daris-products").remove(paths);
    if (storageError) redirect("/admin?section=catalogue&error=product-storage");
  }
  redirect("/admin?section=catalogue&saved=product-deleted");
}
