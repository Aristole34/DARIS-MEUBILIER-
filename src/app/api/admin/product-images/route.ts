"use server";

import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 12;
const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function hasValidImageSignature(bytes: Uint8Array, mime: string) {
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (mime === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (mime === "image/avif") return String.fromCharCode(...bytes.slice(4, 12)).includes("ftyp") && /avif|avis/.test(String.fromCharCode(...bytes.slice(8, 16)));
  return false;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Votre session a expiré. Reconnectez-vous.", 401);

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (adminError || !admin) return jsonError("Accès administrateur requis.", 403);

  const form = await request.formData();
  const productId = String(form.get("productId") || "").trim();
  const files = form.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
    return jsonError("Produit invalide.", 400);
  }
  if (!files.length || files.length > MAX_FILES) return jsonError("Choisissez entre 1 et 12 images.", 400);

  const { data: product, error: productError } = await supabase
    .from("products").select("id,name").eq("id", productId).maybeSingle();
  if (productError || !product) return jsonError("Produit introuvable.", 404);

  const { data: existing, error: existingError } = await supabase
    .from("product_images").select("id,sort_order").eq("product_id", productId).order("sort_order", { ascending: false }).limit(12);
  if (existingError) return jsonError("Impossible de lire les photos actuelles.", 500);
  if ((existing?.length || 0) + files.length > 24) return jsonError("Un produit peut contenir au maximum 24 images.", 400);

  for (const file of files) {
    if (!(file.type in MIME_EXTENSIONS) || file.size > MAX_FILE_SIZE) {
      return jsonError("Format non accepté ou image supérieure à 10 Mo.", 400);
    }
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!hasValidImageSignature(bytes, file.type)) return jsonError("Un fichier ne semble pas être une image valide.", 400);
  }

  const uploadedPaths: string[] = [];
  const rows: Record<string, unknown>[] = [];
  const startOrder = (existing?.[0]?.sort_order ?? -1) + 1;
  for (const [index, file] of files.entries()) {
    const path = productId + "/" + crypto.randomUUID() + "." + MIME_EXTENSIONS[file.type];
    const { error: uploadError } = await supabase.storage.from("daris-products").upload(path, file, {
      contentType: file.type,
      upsert: false,
      cacheControl: "31536000",
    });
    if (uploadError) {
      if (uploadedPaths.length) await supabase.storage.from("daris-products").remove(uploadedPaths);
      return jsonError("Échec du téléversement. Aucune photo n’a été ajoutée.", 502);
    }
    uploadedPaths.push(path);
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    rows.push({
      product_id: productId,
      storage_path: path,
      image_url: publicFile.publicUrl,
      alt_text: product.name + " — photo " + (startOrder + index + 1),
      alt: product.name,
      sort_order: startOrder + index,
      is_primary: (existing?.length || 0) === 0 && index === 0,
    });
  }

  const { data: inserted, error: insertError } = await supabase
    .from("product_images").insert(rows).select("id,image_url,sort_order,is_primary");
  if (insertError || !inserted) {
    await supabase.storage.from("daris-products").remove(uploadedPaths);
    return jsonError("Les images ont été téléversées mais n’ont pas pu être liées au produit. Réessayez.", 500);
  }

  return NextResponse.json({ images: inserted }, { status: 201 });
}
