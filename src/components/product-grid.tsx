"use client";
import Link from "next/link";
import Image from "next/image";
import {useMemo,useState} from "react";
type Product={slug:string;name:string;category:string;subtitle:string;price:number;image:string};
const money=(n:number)=>new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(n);
export default function ProductGrid({products}:{products:Product[]}){
 const [search,setSearch]=useState("");
 const [category,setCategory]=useState("Tous");
 const categories=["Tous",...Array.from(new Set(products.map(p=>p.category)))];
 const shown=useMemo(()=>products.filter(p=>(category==="Tous"||p.category===category)&&[p.name,p.category,p.subtitle].join(" ").toLowerCase().includes(search.toLowerCase())),[products,category,search]);
 return <><div className="catalog-tools"><label className="catalog-search"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une pièce…"/></label><div className="category-filters">{categories.map(c=><button type="button" key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div></div>{shown.length?<div className="grid">{shown.map(p=><Link href={"/product/"+p.slug} className="product-card" key={p.slug}><div className="product-image"><Image src={p.image} alt={p.name} width={900} height={900} unoptimized/><span className="product-open">Voir la pièce ↗</span></div><div className="product-meta"><div><h3>{p.name}</h3><p>{p.category} · {p.subtitle}</p></div><span className="price">{money(p.price)}</span></div></Link>)}</div>:<div className="collection-empty"><h3>Aucun résultat.</h3><p>Essayez un autre nom ou choisissez une autre catégorie.</p></div>}</>
}