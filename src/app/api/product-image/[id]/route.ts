import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return new Response("Not found",{status:404});
 const supabase=await createClient();
 const {data:image,error}=await supabase.from("product_images").select("image_url").eq("id",id).maybeSingle();
 if(error||!image?.image_url)return new Response("Not found",{status:404});
 const upstream=await fetch(image.image_url,{next:{revalidate:86400}});
 if(!upstream.ok||!upstream.body)return new Response("Image temporarily unavailable",{status:502});
 const contentType=upstream.headers.get("content-type")||"image/jpeg";
 if(!contentType.startsWith("image/"))return new Response("Invalid image",{status:415});
 return new Response(upstream.body,{status:200,headers:{"Content-Type":contentType,"Cache-Control":"public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400","X-Content-Type-Options":"nosniff"}});
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return new Response("Image invalide", { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return new Response("Session expirée", { status: 401 });
  const { data: admin, error: adminError } = await supabase.from("admin_users")
    .select("user_id").eq("user_id", user.id).maybeSingle();
  if (adminError || !admin) return new Response("Accès administrateur requis", { status: 403 });

  const { data: image, error: imageError } = await supabase.from("product_images")
    .select("id,product_id,storage_path,is_primary").eq("id", id).maybeSingle();
  if (imageError || !image) return new Response("Image introuvable", { status: 404 });

  const { data: product, error: productError } = await supabase.from("products")
    .select("id,is_published").eq("id", image.product_id).maybeSingle();
  if (productError || !product) return new Response("Produit introuvable", { status: 404 });

  const { count, error: countError } = await supabase.from("product_images")
    .select("id", { count: "exact", head: true }).eq("product_id", image.product_id);
  if (countError) return new Response("Impossible de vérifier la galerie", { status: 500 });
  if (product.is_published && (count || 0) <= 1) {
    return Response.json({ error: "Un produit publié doit conserver au moins une photo. Dépubliez-le avant de retirer sa dernière image." }, { status: 409 });
  }

  const { error: deleteError } = await supabase.from("product_images").delete().eq("id", id);
  if (deleteError) return new Response("Impossible de retirer cette photo", { status: 500 });

  if (image.is_primary) {
    const { data: nextImage } = await supabase.from("product_images")
      .select("id").eq("product_id", image.product_id)
      .order("sort_order", { ascending: true }).limit(1).maybeSingle();
    if (nextImage) await supabase.from("product_images").update({ is_primary: true }).eq("id", nextImage.id);
  }

  if (image.storage_path) {
    const { error: storageError } = await supabase.storage.from("daris-products").remove([image.storage_path]);
    if (storageError) return Response.json({ deleted: true, warning: "Photo retirée du catalogue, mais le fichier de stockage doit être nettoyé." });
  }
  return Response.json({ deleted: true });
}
