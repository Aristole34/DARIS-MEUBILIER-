import Image from "next/image";
import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import LandingOrderButton from "@/components/landing-order-button";

export const dynamic="force-dynamic";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const supabase=await createClient();
 const {data}=await supabase.from("products").select("name,short_description").eq("slug",slug).eq("is_published",true).maybeSingle();
 return {title:data?.name?data.name+" | DARIS":"DARIS — Produit",description:data?.short_description||"Découvrez cette pièce DARIS."};
}

export default async function ProductLandingPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const supabase=await createClient();

 // Load the published product first. Do not make the landing campaign or image
 // relationship a requirement for finding a real published product.
 const {data:product,error:productError}=await supabase.from("products")
  .select("id,name,slug,short_description,description,price_dzd,stock,is_published,specifications,category_id")
  .eq("slug",slug).eq("is_published",true).maybeSingle();
 if(productError) console.error("DARIS product landing product query:",productError.message);
 if(!product) notFound();

 const [{data:landing,error:landingError},{data:imageRows,error:imageError},{data:category}]=await Promise.all([
  supabase.from("landing_campaigns").select("title,subtitle,description,cta_text,accent_color,is_active")
   .eq("product_id",product.id).eq("is_active",true).maybeSingle(),
  supabase.from("product_images").select("image_url,sort_order")
   .eq("product_id",product.id).order("sort_order",{ascending:true}),
  product.category_id?supabase.from("categories").select("name").eq("id",product.category_id).maybeSingle():Promise.resolve({data:null,error:null})
 ]);
 if(landingError) console.error("DARIS landing campaign query:",landingError.message);
 if(imageError) console.error("DARIS product images query:",imageError.message);
 const images=(imageRows||[]).map((x:any)=>x.image_url).filter((x:any)=>typeof x==="string"&&x.length>0);
 const heroImage=images[0]||"";
 const specs=product.specifications||{};
 const colors=Array.isArray(specs.colors)?specs.colors:[];
 const money=new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(Number(product.price_dzd||0));
 const title=landing?.title||product.name;
 const subtitle=landing?.subtitle||product.short_description||"Un design pensé pour votre quotidien.";
 const description=landing?.description||product.description||product.short_description||"Contactez notre équipe pour obtenir plus d'informations sur cette pièce.";
 const accent=landing?.accent_color||"#b99b79";
 return <main className="landing-page" style={{"--landing-accent":accent} as React.CSSProperties}>
  <header className="landing-header"><Link href="/" className="landing-brand">DARIS <span>FURNITURE</span></Link><Link href="/boutique">Voir la boutique ↗</Link></header>
  <section className="landing-hero">
   <div className="landing-copy"><p className="eyebrow">DARIS / {category?.name||"COLLECTION"}</p><p className="landing-kicker">UNE PIÈCE POUR VOTRE INTÉRIEUR</p><h1>{title}</h1><p className="landing-subtitle">{subtitle}</p><div className="landing-price">{money}</div><LandingOrderButton slug={product.slug} label={landing?.cta_text||"Commander maintenant"}/><p className="landing-trust">Commande simple · Confirmation par notre équipe · Livraison selon votre wilaya</p></div>
   <div className="landing-visual">{heroImage?<Image src={heroImage} alt={product.name} fill priority unoptimized sizes="(max-width:800px) 100vw, 55vw"/>:<div className="landing-no-image"><b>DARIS</b><span>Photos bientôt disponibles</span></div>}<span>COLLECTION DARIS</span></div>
  </section>
  <section className="landing-details"><div><p className="eyebrow">01 / LA PIÈCE</p><h2>{product.name}</h2><p>{description}</p></div>
   <div className="landing-specs">{specs.material?<p><span>Matière</span><b>{String(specs.material)}</b></p>:null}{specs.dimensions?<p><span>Dimensions</span><b>{String(specs.dimensions)}</b></p>:null}{colors.length?<p><span>Finitions</span><b>{colors.join(" · ")}</b></p>:null}<p><span>Disponibilité</span><b>{Number(product.stock)>0?"Disponible sur demande":"À confirmer avec notre équipe"}</b></p></div>
  </section>
  {images.length>1?<section className="landing-gallery"><p className="eyebrow">02 / DÉTAILS EN IMAGES</p><div>{images.slice(1,5).map((src:string,i:number)=><div key={src+i}><Image src={src} alt={product.name+" détail "+(i+1)} fill unoptimized sizes="(max-width:800px) 50vw, 25vw"/></div>)}</div></section>:null}
  <section className="landing-final"><p className="eyebrow">VOTRE PROCHAINE PIÈCE DARIS</p><h2>Prêt à donner vie à votre intérieur ?</h2><p>Envoyez votre demande en quelques instants. Notre équipe vous contacte pour confirmer la disponibilité et la livraison.</p><LandingOrderButton slug={product.slug} label={landing?.cta_text||"Commander maintenant"}/></section>
  <footer className="landing-footer"><b>DARIS FURNITURE</b><span>Mobilier · Design · Quotidien</span><Link href="/boutique">Explorer la boutique ↗</Link></footer>
 </main>;
}