import ProductGrid from "@/components/product-grid";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export default async function Boutique(){
 const supabase=await createClient();
 const {data:rows,error}=await supabase.from("products").select("id,name,slug,short_description,price_dzd,category_id").or("is_published.eq.true,status.eq.published").order("created_at",{ascending:false});
 if(error)return <section className="shell catalog"><div className="collection-empty"><h2>Catalogue temporairement indisponible.</h2><p>Veuillez actualiser la page dans quelques instants.</p></div></section>;
 const products=rows||[];
 const ids=products.map(p=>p.id);
 const categoryIds=[...new Set(products.map(p=>p.category_id).filter(v=>Boolean(v)))];
 const [{data:images},{data:categories}]=await Promise.all([
  ids.length?supabase.from("product_images").select("id,product_id,sort_order").in("product_id",ids).order("sort_order",{ascending:true}):Promise.resolve({data:[]}),
  categoryIds.length?supabase.from("categories").select("id,name").in("id",categoryIds):Promise.resolve({data:[]})
 ]);
 const categoryMap=new Map((categories||[]).map(c=>[c.id,c.name]));
 const imageMap=new Map();
 for(const image of images||[])if(!imageMap.has(image.product_id))imageMap.set(image.product_id,image.id);
 const mapped=products.map(p=>({slug:p.slug,name:p.name,category:categoryMap.get(p.category_id||"")||"Mobilier",subtitle:p.short_description||"Collection DARIS",price:Number(p.price_dzd||0),image:imageMap.has(p.id)?"/api/product-image/"+imageMap.get(p.id):""}));
 return <section className="shell catalog"><div className="catalog-top"><div><p className="eyebrow">DARIS / COLLECTION</p><h1>La boutique.</h1><p style={{color:"var(--muted)"}}>Mobilier & objets pour les espaces de vie.</p></div><span>{products.length+" pièces présentées"}</span></div>{mapped.length?<ProductGrid products={mapped}/>:<div className="collection-empty"><span>CATALOGUE</span><h2>Les pièces arrivent bientôt.</h2><p>Aucun produit publié n'a été trouvé.</p></div>}</section>;
}
