import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IMAGE_PATH = /^[0-9a-f-]{36}\.(jpg|png|webp|avif)$/i;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Session administrateur requise." }, { status: 401 });

  const { data: admin, error: adminError } = await supabase.from("admin_users")
    .select("user_id").eq("user_id", user.id).maybeSingle();
  if (adminError || !admin) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const body = await request.json().catch(() => null) as {
    productId?: string;
    images?: { path?: string; image_url?: string }[];
  } | null;
  const productId = String(body?.productId || "");
  const images = body?.images;
  if (!UUID.test(productId)) return NextResponse.json({ error: "Produit invalide." }, { status: 400 });
  if (!Array.isArray(images) || !images.length || images.length > 12) {
    return NextResponse.json({ error: "Sélectionnez entre 1 et 12 images." }, { status: 400 });
  }

  const { data: product, error: productError } = await supabase.from("products")
    .select("id,name").eq("id", productId).maybeSingle();
  if (productError || !product) return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });

  const paths: string[] = [];
  for (const image of images) {
    const path = String(image?.path || "");
    const fileName = path.startsWith(productId + "/") ? path.slice(productId.length + 1) : "";
    if (!IMAGE_PATH.test(fileName)) {
      return NextResponse.json({ error: "Chemin de fichier invalide." }, { status: 400 });
    }
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    if (String(image?.image_url || "") !== publicFile.publicUrl || paths.includes(path)) {
      return NextResponse.json({ error: "Référence d’image invalide." }, { status: 400 });
    }
    paths.push(path);
  }

  const { data: stored, error: storageListError } = await supabase.storage.from("daris-products").list(productId, { limit: 100 });
  if (storageListError) return NextResponse.json({ error: "Impossible de vérifier les fichiers téléversés." }, { status: 500 });
  const storedNames = new Set((stored || []).map(file => file.name));
  if (paths.some(path => !storedNames.has(path.slice(productId.length + 1)))) {
    return NextResponse.json({ error: "Un fichier téléversé est introuvable." }, { status: 400 });
  }

  const { data: existing, error: existingError } = await supabase.from("product_images")
    .select("sort_order", { count: "exact" }).eq("product_id", productId)
    .order("sort_order", { ascending: false }).limit(1);
  if (existingError) return NextResponse.json({ error: "Impossible de lire la galerie actuelle." }, { status: 500 });
  const { count, error: countError } = await supabase.from("product_images")
    .select("id", { count: "exact", head: true }).eq("product_id", productId);
  if (countError) return NextResponse.json({ error: "Impossible de compter les images actuelles." }, { status: 500 });
  if ((count || 0) + paths.length > 24) return NextResponse.json({ error: "Un produit peut contenir au maximum 24 images." }, { status: 400 });

  const start = (existing?.[0]?.sort_order ?? -1) + 1;
  const rows = paths.map((path, index) => {
    const { data: publicFile } = supabase.storage.from("daris-products").getPublicUrl(path);
    return {
      product_id: productId,
      storage_path: path,
      image_url: publicFile.publicUrl,
      alt_text: product.name + " — photo " + (start + index + 1),
      alt: product.name,
      sort_order: start + index,
      is_primary: start + index === 0,
    };
  });

  const { data: inserted, error: insertError } = await supabase.from("product_images")
    .insert(rows).select("id,image_url,alt_text,sort_order,is_primary");
  if (insertError) {
    await supabase.storage.from("daris-products").remove(paths);
    return NextResponse.json({ error: "Les images n’ont pas pu être liées au produit." }, { status: 500 });
  }

  return NextResponse.json({ success: true, images: inserted }, { status: 201 });
}
