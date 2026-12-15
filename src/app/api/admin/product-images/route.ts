import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX_FILE = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Session administrateur requise." }, { status: 401 });

  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const form = await request.formData();
  const productId = String(form.get("productId") || "");
  if (!UUID.test(productId)) return NextResponse.json({ error: "Produit invalide." }, { status: 400 });

  const { data: product, error: productError } = await supabase.from("products").select("id,name").eq("id", productId).maybeSingle();
  if (productError || !product) return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });

  const files = form.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
  if (!files.length || files.length > 12) return NextResponse.json({ error: "Sélectionnez entre 1 et 12 images." }, { status: 400 });
  if (files.some(file => !ALLOWED.has(file.type) || file.size > MAX_FILE)) {
    return NextResponse.json({ error: "Formats acceptés : JPG, PNG, WEBP, AVIF — 10 Mo maximum par image." }, { status: 400 });
  }

  const { data: current } = await supabase.from("product_images").select("sort_order,is_primary").eq("product_id", productId).order("sort_order", { ascending: false }).limit(1);
  const start = (current?.[0]?.sort_order ?? -1) + 1;
  const rows: { product_id: string; storage_path: string; image_url: string; alt_text: string; alt: string; sort_order: number; is_primary: boolean }[] = [];
  const uploadedPaths: string[] = [];

  for (let index = 0; index < files.length; index++) {
    const file = files[index];
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = productId + "/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await supabase.storage.from("daris-products").upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      return NextResponse.json({ error: "Échec du téléversement : " + uploadError.message }, { status: 502 });
    }
    uploadedPaths.push(path);
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    rows.push({
      product_id: productId,
      storage_path: path,
      image_url: publicFile.publicUrl,
      alt_text: product.name + " — photo " + (start + index + 1),
      alt: product.name,
      sort_order: start + index,
      is_primary: start + index === 0
    });
  }

  const { data: inserted, error: insertError } = await supabase.from("product_images").insert(rows).select("id,image_url,alt_text,sort_order,is_primary");
  if (insertError) {
    await supabase.storage.from("daris-products").remove(uploadedPaths);
    return NextResponse.json({ error: "Les images ont été téléversées mais leur liaison au produit a échoué : " + insertError.message }, { status: 502 });
  }

  return NextResponse.json({ success: true, images: inserted });
}
