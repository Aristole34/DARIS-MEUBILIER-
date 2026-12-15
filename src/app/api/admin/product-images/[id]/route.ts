import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return errorResponse("Image invalide.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return errorResponse("Votre session a expiré.", 401);

  const { data: admin, error: adminError } = await supabase
    .from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (adminError || !admin) return errorResponse("Accès administrateur requis.", 403);

  const { data: image, error: imageError } = await supabase
    .from("product_images")
    .select("id,product_id,storage_path,is_primary")
    .eq("id", id)
    .maybeSingle();
  if (imageError || !image) return errorResponse("Image introuvable.", 404);

  const { data: product, error: productError } = await supabase
    .from("products").select("id,is_published").eq("id", image.product_id).maybeSingle();
  if (productError || !product) return errorResponse("Produit introuvable.", 404);

  const { count, error: countError } = await supabase
    .from("product_images").select("id", { count: "exact", head: true }).eq("product_id", image.product_id);
  if (countError) return errorResponse("Impossible de vérifier la galerie.", 500);
  if (product.is_published && (count || 0) <= 1) {
    return errorResponse("Un produit publié doit conserver au moins une photo. Dépubliez-le avant de retirer sa dernière image.", 409);
  }

  const { error: deleteError } = await supabase.from("product_images").delete().eq("id", id);
  if (deleteError) return errorResponse("Impossible de retirer cette image.", 500);

  if (image.is_primary) {
    const { data: nextImage } = await supabase.from("product_images")
      .select("id").eq("product_id", image.product_id)
      .order("sort_order", { ascending: true }).limit(1).maybeSingle();
    if (nextImage) {
      await supabase.from("product_images").update({ is_primary: true }).eq("id", nextImage.id);
    }
  }

  if (image.storage_path) {
    const { error: storageError } = await supabase.storage.from("daris-products").remove([image.storage_path]);
    if (storageError) {
      return NextResponse.json({ warning: "L’image a été retirée du catalogue, mais le fichier de stockage doit être nettoyé.", deleted: true });
    }
  }

  return NextResponse.json({ deleted: true });
}
