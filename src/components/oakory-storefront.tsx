"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Filter, Heart, Home, Search, ShoppingBag, SlidersHorizontal, X, Store } from "lucide-react";

export type OakoryProduct = {
  id?: string; slug: string; name: string; category: string; price: number;
  subtitle: string; description: string; image: string; images: string[];
  material: string; dimensions: string; colors: string[]; featured?: boolean;
};

const money = (value:number) => new Intl.NumberFormat("fr-DZ", { maximumFractionDigits:0 }).format(value) + " DA";
const readCart = (): {slug:string;quantity:number}[] => {
  try { const value=JSON.parse(localStorage.getItem("daris-cart")||"[]"); return Array.isArray(value)?value:[]; } catch { return []; }
};

function ProductCard({ product }: {product:OakoryProduct}) {
  const [favorite,setFavorite]=useState(false);
  const [added,setAdded]=useState(false);
  useEffect(()=>{try{const ids=JSON.parse(localStorage.getItem("daris-favorites")||"[]");setFavorite(Array.isArray(ids)&&ids.includes(product.slug));}catch{}},[product.slug]);
  function toggleFavorite(){
    const ids:string[] = (()=>{try{return JSON.parse(localStorage.getItem("daris-favorites")||"[]")}catch{return []}})();
    const next=ids.includes(product.slug)?ids.filter(x=>x!==product.slug):[...ids,product.slug];
    localStorage.setItem("daris-favorites",JSON.stringify(next));setFavorite(next.includes(product.slug));window.dispatchEvent(new Event("daris-favorites-updated"));
  }
  function addCart(){
    const cart=readCart();const found=cart.find(x=>x.slug===product.slug);
    if(found)found.quantity=Math.min(20,Number(found.quantity||0)+1);else cart.push({slug:product.slug,quantity:1});
    localStorage.setItem("daris-cart",JSON.stringify(cart));window.dispatchEvent(new Event("daris-cart-updated"));setAdded(true);window.setTimeout(()=>setAdded(false),1300);
  }
  return <article className="oak-product-card">
    <div className="oak-product-media">
      <Link href={"/p/"+product.slug} aria-label={"Voir "+product.name} className="oak-product-image">
        {product.image?<Image src={product.image} alt={product.name} fill sizes="(max-width:700px) 46vw, 260px" unoptimized/>:<span className="oak-image-empty">DARIS</span>}
      </Link>
      <button type="button" className={"oak-heart "+(favorite?"is-favorite":"")} onClick={toggleFavorite} aria-label={favorite?"Retirer des favoris":"Ajouter aux favoris"}><Heart size={17} fill={favorite?"currentColor":"none"}/></button>
      {product.featured?<span className="oak-new-badge">Populaire</span>:null}
    </div>
    <Link href={"/p/"+product.slug} className="oak-product-info">
      <span className="oak-product-name">{product.name}</span>
      {product.colors?.length?<span className="oak-swatches">{product.colors.slice(0,2).map((c,i)=><i key={i} title={c} style={{background:c.startsWith("#")?c:"#d5d9df"}}/>)}{product.colors.length>2?<small>+{product.colors.length-2}</small>:null}</span>:null}
      <strong>{money(product.price)}</strong>
      {product.subtitle?<small>{product.subtitle}</small>:null}
    </Link>
    <button type="button" className="oak-quick-add" onClick={addCart}>{added?<><Check size={14}/> Ajouté</>:<><ShoppingBag size={14}/> Ajouter au panier</>}</button>
  </article>;
}

function CartSummary({products}:{products:OakoryProduct[]}) {
  const [cart,setCart]=useState<{slug:string;quantity:number}[]>([]);
  useEffect(()=>{const update=()=>setCart(readCart());update();window.addEventListener("daris-cart-updated",update);window.addEventListener("storage",update);return()=>{window.removeEventListener("daris-cart-updated",update);window.removeEventListener("storage",update)}},[]);
  const count=cart.reduce((s,x)=>s+Number(x.quantity||0),0);
  const total=cart.reduce((s,x)=>s+(products.find(p=>p.slug===x.slug)?.price||0)*Number(x.quantity||0),0);
  const first=products.find(p=>p.slug===cart[0]?.slug);
  if(!count)return null;
  return <div className="oak-sticky-cart">
    <div className="oak-cart-thumb">{first?.image?<Image src={first.image} alt="" fill sizes="48px" unoptimized/>:<ShoppingBag size={18}/>}</div>
    <div className="oak-cart-copy"><b>{count} article{count>1?"s":""} dans le panier</b><strong>{money(total)}</strong></div>
    <Link href="/panier">Voir le panier <ArrowRight size={15}/></Link>
  </div>;
}

function FilterSheet({open,onClose,sort,setSort,category,setCategory,categories}:{open:boolean;onClose:()=>void;sort:string;setSort:(v:string)=>void;category:string;setCategory:(v:string)=>void;categories:string[]}) {
  if(!open)return null;
  return <div className="oak-sheet-backdrop" onClick={onClose}>
    <section className="oak-filter-sheet" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Filtres">
      <div className="oak-sheet-head"><b>Filtrer et trier</b><button onClick={onClose} aria-label="Fermer"><X/></button></div>
      <h3>Catégorie</h3><div className="oak-sheet-chips">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
      <h3>Trier par</h3><div className="oak-sheet-chips">{[["popular","Populaires"],["recent","Plus récents"],["asc","Prix croissant"],["desc","Prix décroissant"]].map(([v,l])=><button key={v} className={sort===v?"active":""} onClick={()=>setSort(v)}>{l}</button>)}</div>
      <div className="oak-sheet-actions"><button className="oak-reset" onClick={()=>{setCategory("Tout");setSort("popular")}}>Réinitialiser</button><button className="oak-apply" onClick={onClose}>Appliquer</button></div>
    </section>
  </div>;
}

export function OakoryHome({products}:{products:OakoryProduct[]}) {
  const [search,setSearch]=useState("");
  const [category,setCategory]=useState("Tout");
  const [slide,setSlide]=useState(0);
  const categories=["Tout",...Array.from(new Set(products.map(p=>p.category).filter(Boolean)))];
  const featured=products.filter(p=>p.featured);
  const slides=featured.length?featured:products.filter(p=>p.image).slice(0,3);
  const picks=products.filter(p=>p.featured);
  const shown=picks;
  const filtered=shown.filter(p=>(category==="Tout"||p.category===category)&&[p.name,p.category,p.subtitle,p.material,p.dimensions,...(p.colors||[])].join(" ").toLowerCase().includes(search.toLowerCase()));
  const active=slides[slide]||slides[0];
  return <div className="oak-page">
    <section className="oak-home-top">
      <div className="oak-search-row"><label className="oak-search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher meubles, déco..."/></label><button className="oak-filter-square" onClick={()=>document.getElementById("oak-home-categories")?.scrollIntoView({behavior:"smooth"})} aria-label="Voir les catégories"><SlidersHorizontal size={19}/></button></div>
      <div className="oak-category-row" id="oak-home-categories">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
      {active?<section className="oak-hero-carousel">
        <div className="oak-hero-copy"><span className="oak-hero-kicker">SÉLECTION DARIS</span><h1>{active.name}</h1><p>{active.subtitle||active.category}</p><Link href={"/p/"+active.slug}>Voir maintenant <ArrowRight size={16}/></Link></div>
        {active.image?<div className="oak-hero-photo"><Image src={active.image} alt={active.name} fill priority sizes="(max-width:700px) 46vw, 420px" unoptimized/></div>:null}
        {slides.length>1?<div className="oak-hero-dots">{slides.map((p,i)=><button key={p.slug} aria-label={"Bannière "+(i+1)} className={i===slide?"active":""} onClick={()=>setSlide(i)}/>)}</div>:null}
        {slides.length>1?<button className="oak-hero-next" onClick={()=>setSlide((slide+1)%slides.length)} aria-label="Bannière suivante"><ArrowRight size={17}/></button>:null}
      </section>:<section className="oak-hero-empty"><b>DARIS</b><h1>Votre intérieur, votre style.</h1><p>Découvrez les produits disponibles dans notre catalogue.</p><Link href="/boutique">Explorer la boutique <ArrowRight size={16}/></Link></section>}
    </section>
    <section className="oak-section" id="collections">
      <div className="oak-section-heading"><div><span>NOTRE SÉLECTION</span><h2>Les plus demandés</h2></div><Link href="/boutique">Voir tout <ArrowUpRight size={15}/></Link></div>
      {filtered.length?<div className="oak-products-rail">{filtered.map(p=><ProductCard key={p.slug} product={p}/>)}</div>:<div className="oak-empty">Aucun produit ne correspond à votre recherche.</div>}
    </section>
    <section className="oak-trust-strip"><div><ShoppingBag/><b>Catalogue en direct</b><small>Produits publiés par DARIS</small></div><div><Check/><b>Commande simple</b><small>Panier sans compte obligatoire</small></div><div><Heart/><b>Vos favoris</b><small>Retrouvez vos pièces préférées</small></div></section>
    <CartSummary products={products}/>
  </div>;
}

export function OakoryShop({products}:{products:OakoryProduct[]}) {
  const [search,setSearch]=useState("");
  const [category,setCategory]=useState("Tout");
  const [sort,setSort]=useState("popular");
  const [sheet,setSheet]=useState(false);
  const categories=["Tout",...Array.from(new Set(products.map(p=>p.category).filter(Boolean)))];
  const shown=useMemo(()=>products.filter(p=>(category==="Tout"||p.category===category)&&[p.name,p.category,p.subtitle,p.material,p.dimensions,...(p.colors||[])].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==="asc"?a.price-b.price:sort==="desc"?b.price-a.price:sort==="recent"?0:Number(Boolean(b.featured))-Number(Boolean(a.featured))),[products,category,search,sort]);
  return <div className="oak-page oak-shop-page">
    <div className="oak-shop-top"><Link href="/" aria-label="Retour"><ArrowLeft size={19}/></Link><label className="oak-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher dans la boutique..."/><button onClick={()=>setSheet(true)} aria-label="Filtres"><Filter size={17}/></button></label><Link href="/panier" className="oak-shop-cart" aria-label="Panier"><ShoppingBag size={20}/></Link></div>
    <header className="oak-shop-title"><span>DARIS / BOUTIQUE</span><h1>La boutique</h1><p>Trouvez les pièces parfaites pour votre espace.</p></header>
    <div className="oak-filter-pills"><button onClick={()=>setSheet(true)}><SlidersHorizontal size={15}/> Filtrer</button><button onClick={()=>setSheet(true)}>Trier <ChevronDown size={14}/></button><button onClick={()=>{setSort("asc");setSheet(true)}}>Prix <ChevronDown size={14}/></button><button onClick={()=>setSheet(true)}>Catégorie <ChevronDown size={14}/></button></div>
    <div className="oak-shop-category">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <div className="oak-shop-count">{shown.length} produit{shown.length!==1?"s":""}</div>
    {shown.length?<div className="oak-shop-grid">{shown.map(p=><ProductCard key={p.slug} product={p}/>)}</div>:<div className="oak-empty">Aucun produit publié ne correspond à ces filtres.</div>}
    <FilterSheet open={sheet} onClose={()=>setSheet(false)} sort={sort} setSort={setSort} category={category} setCategory={setCategory} categories={categories}/>
    <CartSummary products={products}/>
  </div>;
}


export function OakoryFavorites({products}:{products:OakoryProduct[]}) {
  const [favoriteSlugs,setFavoriteSlugs]=useState<string[]>([]);
  useEffect(()=>{
    const refresh=()=>{
      try {
        const saved=JSON.parse(localStorage.getItem("daris-favorites")||"[]");
        setFavoriteSlugs(Array.isArray(saved)?saved.filter((value):value is string=>typeof value==="string"):[]);
      } catch { setFavoriteSlugs([]); }
    };
    refresh();
    window.addEventListener("daris-favorites-updated",refresh);
    window.addEventListener("storage",refresh);
    return ()=>{
      window.removeEventListener("daris-favorites-updated",refresh);
      window.removeEventListener("storage",refresh);
    };
  },[]);
  const saved=products.filter(product=>favoriteSlugs.includes(product.slug));
  return <div className="oak-page oak-shop-page">
    <header className="oak-shop-title"><span>DARIS / VOS FAVORIS</span><h1>Vos pièces préférées</h1><p>Votre sélection reste enregistrée sur cet appareil, sans création de compte.</p></header>
    {saved.length?<div className="oak-shop-grid">{saved.map(product=><ProductCard key={product.slug} product={product}/>)}</div>:<div className="oak-empty"><Heart size={26}/><p>Vous n’avez pas encore ajouté de favoris.</p><Link href="/boutique">Explorer la boutique <ArrowRight size={16}/></Link></div>}
    <CartSummary products={products}/>
  </div>;
}
\nexport function OakoryBottomNav() {
  const [path,setPath]=useState("/");
  useEffect(()=>{setPath(window.location.pathname)},[]);
  const items=[{href:"/",label:"Accueil",icon:Home},{href:"/boutique",label:"Boutique",icon:Store},{href:"/favoris",label:"Favoris",icon:Heart},{href:"/panier",label:"Panier",icon:ShoppingBag}];
  return <nav className="oak-bottom-nav" aria-label="Navigation mobile">{items.map(item=>{const Icon=item.icon;return <Link key={item.href} href={item.href} className={path===item.href?"active":""}><Icon size={19}/><span>{item.label}</span></Link>})}</nav>;
}
