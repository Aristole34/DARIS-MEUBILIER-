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
