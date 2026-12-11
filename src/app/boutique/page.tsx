"use client";
import {useEffect,useState} from "react";
import ProductGrid from "@/components/product-grid";
import {supabase} from "@/lib/supabase";

type CatalogItem={id:string;slug:string;name:string;category:string;subtitle:string;price:number;image:string};
type CategoryRow={id:string;name:string};
type ImageRow={product_id:string;image_url:string;sort_order:number};
type ProductRow={id:string;slug:string;name:string;short_description:string|null;price_dzd:number|null;category_id:string|null};

export default function Boutique(){
 const [products,setProducts]=useState<CatalogItem[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{
  let alive=true;
  async function load(){
   if(!supabase){if(alive){setError("Connexion au catalogue indisponible.");setLoading(false);}return;}
   const {data:rows,error:productError}=await supabase.from("products")
    .select("id,name,slug,short_description,price_dzd,category_id,is_published,status")
    .or("is_published.eq.true,status.eq.published")
    .order("created_at",{ascending:false});
   if(productError){console.error("DARIS storefront products:",productError);if(alive){setError(productError.message);setLoading(false);}return;}
   const typedRows=(rows||[]) as ProductRow[];
   const ids=typedRows.map(r=>r.id);
   const categoryIds=[...new Set(typedRows.map(r=>r.category_id).filter((v):v is string=>Boolean(v)))];
   const [{data:images,error:imageError},{data:categories,error:categoryError}]=await Promise.all([
    ids.length?supabase.from("product_images").select("product_id,image_url,sort_order").in("product_id",ids).order("sort_order",{ascending:true}):Promise.resolve({data:[],error:null} as any),
    categoryIds.length?supabase.from("categories").select("id,name").in("id",categoryIds):Promise.resolve({data:[],error:null} as any)
   ]);
   if(imageError)console.error("DARIS storefront images:",imageError);
   if(categoryError)console.error("DARIS storefront categories:",categoryError);
   const categoryRows=(categories||[]) as CategoryRow[];
   const imageRows=(images||[]) as ImageRow[];
   const categoryMap=new Map<string,string>(categoryRows.map((c:CategoryRow):[string,string]=>[c.id,c.name]));
   const imageMap=new Map<string,string>();
   for(const image of imageRows)if(!imageMap.has(image.product_id))imageMap.set(image.product_id,image.image_url);
   const mapped:CatalogItem[]=typedRows.map((r:ProductRow)=>({id:r.id,slug:r.slug,name:r.name,category:categoryMap.get(r.category_id||"")||"Mobilier",subtitle:r.short_description||"Collection DARIS",price:Number(r.price_dzd||0),image:imageMap.get(r.id)||"https://images.unsplash.com/photo-1598300053653-7c4f8c8b4f2d?w=1000"}));
   if(alive){setProducts(mapped);setLoading(false);}
  }
  load().catch(e=>{console.error(e);if(alive){setError(e instanceof Error?e.message:"Impossible de charger le catalogue.");setLoading(false);}});
  return ()=>{alive=false;};
 },[]);
 return <section className="shell catalog">
  <div className="catalog-top"><div><p className="eyebrow">DARIS / COLLECTION</p><h1>La boutique.</h1><p style={{color:"var(--muted)"}}>Mobilier & objets pour les espaces de vie.</p></div><span>{loading?"Chargement…":products.length+" pièces présentées"}</span></div>
  {loading?<div className="collection-empty"><h2>Chargement du catalogue…</h2></div>:products.length?<ProductGrid products={products.map(p=>({slug:p.slug,name:p.name,category:p.category,subtitle:p.subtitle,price:p.price,image:p.image}))}/>:<div className="collection-empty"><span>CATALOGUE</span><h2>Les pièces arrivent bientôt.</h2><p>{error||"Aucun produit publié n'a été trouvé."}</p></div>}
 </section>;
}
