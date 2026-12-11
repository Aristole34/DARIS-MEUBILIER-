"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useEffect,useState} from "react";
import {ArrowLeft,ArrowUpRight,ShoppingBag} from "lucide-react";
import {supabase,Product,money} from "@/lib/supabase";

export default function ProductPage(){
 const params=useParams<{slug:string}>();
 const [p,setP]=useState<Product|null>(null),[photo,setPhoto]=useState(""),[qty,setQty]=useState(1),[busy,setBusy]=useState(true);
 useEffect(()=>{
  if(!supabase){setBusy(false);return;}
  supabase.from("products").select("*,product_images(*)").eq("slug",params.slug).eq("status","published").single().then(({data})=>{
   const x=data as Product|null;setP(x);
   setPhoto(x?.product_images?.find(i=>i.is_primary)?.image_url||x?.product_images?.[0]?.image_url||"");
   setBusy(false);
  });
 },[params.slug]);
 if(busy)return <main className="simple-state">Loading product…</main>;
 if(!p)return <main className="simple-state"><h1>Piece not found</h1><Link href="/boutique">Return to the collection ↗</Link></main>;
 const whatsappText=encodeURIComponent(`Bonjour DARIS, je souhaite connaître la disponibilité de : ${p.name} — prix affiché : ${money(p.price)}.`);
 return <main>
  <header className="header wrap"><Link href="/" className="wordmark">daris<span>.</span></Link><Link href="/boutique" className="text-link"><ArrowLeft/> Back to collection</Link></header>
  <section className="product-detail wrap">
   <div><div className="detail-main-image"><img src={photo||"https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1200"} alt={p.name}/></div>
    <div className="thumbs">{(p.product_images||[]).map(i=><button key={i.id} className="thumb" onClick={()=>setPhoto(i.image_url)}><img src={i.image_url} alt={i.alt_text||p.name}/></button>)}</div>
   </div>
   <div className="detail-copy"><p className="eyebrow">DARIS / THE COLLECTION</p><h1>{p.name}</h1><p className="detail-price">{money(p.price)}</p>
    <p className="detail-description">{p.description||p.short_description||"A considered piece, selected for its form, comfort and character."}</p>
    <div className="stock-note">{p.stock_quantity>0?"Available":"Availability to confirm with the store"}</div>
    {p.stock_quantity>0?<><div className="qty-row"><span>Quantity</span><div className="qty-control"><button onClick={()=>setQty(Math.max(1,qty-1))}>−</button><b>{qty}</b><button onClick={()=>setQty(Math.min(p.stock_quantity,qty+1))}>+</button></div></div><a className="pill dark buy-button" href={`https://wa.me/213553186650?text=${whatsappText}`}><ShoppingBag/> Order via WhatsApp <ArrowUpRight/></a></>:<a className="pill dark buy-button" href={`https://wa.me/213553186650?text=${whatsappText}`} target="_blank" rel="noreferrer">Ask availability on WhatsApp <ArrowUpRight/></a>}
    <div className="detail-divider"/><h3>Details</h3>{Object.entries(p.specifications||{}).map(([k,v])=><div className="spec-row" key={k}><span>{k}</span><b>{String(v)}</b></div>)}
   </div>
  </section>
  <footer className="footer"><div className="wrap footer-bottom"><span>© DARIS FURNITURE</span><Link href="/boutique">Back to collection</Link></div></footer>
 </main>;
}
