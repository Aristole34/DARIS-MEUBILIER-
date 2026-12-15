"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Heart, MessageCircle, ShoppingBag, Sofa, PackageCheck, Search } from "lucide-react";
import type { Product } from "@/lib/catalog";

type CartLine = { slug: string; quantity: number };
const money = (value: number) => new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 0 }).format(value) + " DA";
function readCart(): CartLine[] {
  try {
    const value = JSON.parse(localStorage.getItem("daris-cart") || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function addToCart(slug: string) {
  const cart = readCart();
  const line = cart.find((item) => item.slug === slug);
  if (line) line.quantity = Math.min(20, Number(line.quantity || 0) + 1);
  else cart.push({ slug, quantity: 1 });
  localStorage.setItem("daris-cart", JSON.stringify(cart));
  window.dispatchEvent(new Event("daris-cart-updated"));
}
function ProductTile({ product, priority = false }: { product: Product; priority?: boolean }) {
  const [favorite, setFavorite] = useState(false);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("daris-favorites") || "[]");
      setFavorite(Array.isArray(ids) && ids.includes(product.slug));
    } catch { /* keep default */ }
  }, [product.slug]);
  function toggleFavorite() {
    let ids: string[] = [];
    try { const saved = JSON.parse(localStorage.getItem("daris-favorites") || "[]"); if (Array.isArray(saved)) ids = saved; } catch { /* empty */ }
    const next = ids.includes(product.slug) ? ids.filter((id) => id !== product.slug) : [...ids, product.slug];
    localStorage.setItem("daris-favorites", JSON.stringify(next));
    setFavorite(next.includes(product.slug));
    window.dispatchEvent(new Event("daris-favorites-updated"));
  }
  function add() {
    addToCart(product.slug);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1300);
  }
  return <article className="dh-product">
    <div className="dh-product-image">
      <Link href={"/p/" + product.slug} aria-label={"Voir " + product.name}>
        {product.image ? <Image src={product.image} alt={product.name} fill priority={priority} sizes="(max-width:700px) 78vw, 300px" unoptimized /> : <span className="dh-no-image">DARIS</span>}
      </Link>
      <button className={"dh-favorite" + (favorite ? " is-active" : "")} onClick={toggleFavorite} aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button>
    </div>
    <div className="dh-product-meta">
      <div><Link href={"/p/" + product.slug} className="dh-product-name">{product.name}</Link><span className="dh-product-category">{product.category}</span></div>
      {product.price > 0 ? <strong>{money(product.price)}</strong> : null}
    </div>
    <button className="dh-add" onClick={add}>{added ? <><Check size={15}/> Ajouté</> : <><ShoppingBag size={15}/> Ajouter</>}</button>
  </article>;
}

function MiniCart({ products }: { products: Product[] }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  useEffect(() => {
    const refresh = () => setCart(readCart());
    refresh();
    window.addEventListener("daris-cart-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("daris-cart-updated", refresh); window.removeEventListener("storage", refresh); };
  }, []);
  const count = cart.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  const total = cart.reduce((sum, item) => sum + (products.find((p) => p.slug === item.slug)?.price || 0) * Math.max(0, Number(item.quantity) || 0), 0);
  const first = products.find((p) => p.slug === cart[0]?.slug);
  if (!count) return null;
  return <aside className="dh-mini-cart" aria-live="polite">
    <span className="dh-mini-thumb">{first?.image ? <Image src={first.image} alt="" fill sizes="42px" unoptimized /> : <ShoppingBag size={18}/>}</span>
    <span className="dh-mini-copy"><b>{count} article{count > 1 ? "s" : ""} dans le panier</b>{total > 0 ? <strong>{money(total)}</strong> : null}</span>
    <Link href="/panier">Voir panier <ArrowRight size={15}/></Link>
  </aside>;
}

export default function EditorialHome({ products }: { products: Product[] }) {
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState("");
  const [showWhatsApp, setShowWhatsApp] = useState(true);
  const touchStart = useRef<number | null>(null);
  const visible = useMemo(() => products.filter((p) => p.price > 0 && [p.name, p.category, p.subtitle, p.material, p.dimensions, ...(p.colors || [])].join(" ").toLowerCase().includes(search.trim().toLowerCase())), [products, search]);
  const featured = visible.filter((p) => p.featured);
  const heroProducts = (featured.length ? featured : visible).slice(0, 5);
  const categories = useMemo(() => {
    const map = new Map<string, { count: number; image: string; slug: string }>();
    for (const product of visible) {
      const current = map.get(product.category);
      if (current) current.count += 1;
      else map.set(product.category, { count: 1, image: product.image, slug: product.slug });
    }
    return [...map.entries()].filter(([name]) => Boolean(name)).map(([name, value]) => ({ name, ...value }));
  }, [visible]);
  const current = heroProducts[slide] || heroProducts[0];
  const waRaw = process.env.NEXT_PUBLIC_DARIS_WHATSAPP || process.env.NEXT_PUBLIC_DARIS_PHONE || "";
  const phone = (process.env.NEXT_PUBLIC_DARIS_PHONE || "").replace(/[^0-9+]/g, "");
  const wa = waRaw.replace(/\D/g, "").replace(/^0/, "213");
  const waHref = wa ? "https://wa.me/" + wa + "?text=" + encodeURIComponent("Bonjour DARIS, je souhaite des informations sur vos meubles.") : "";
  useEffect(() => {
    let previous = window.scrollY;
    const onScroll = () => {
      const next = window.scrollY;
      if (Math.abs(next - previous) > 5) setShowWhatsApp(next < previous || next < 80);
      previous = next;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <div className="dh-home">
    <section className="dh-hero">
      <div className="dh-hero-copy">
        <label className="dh-home-search"><Search size={17}/><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setSlide(0); }} placeholder="Rechercher un meuble, une catégorie…" aria-label="Rechercher dans le catalogue"/></label>
        <p className="dh-eyebrow">DARIS FURNITURE · ALGÉRIE</p>
        <h1>Votre espace,<br/><em>à votre image.</em></h1>
        <p className="dh-intro">Des meubles choisis pour créer un intérieur qui vous ressemble.</p>
        <div className="dh-hero-actions">
          <Link className="dh-button-dark" href="/boutique">Voir les meubles <ArrowUpRight size={17}/></Link>
          {waHref ? <a className="dh-button-outline" href={waHref} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> Commander sur WhatsApp</a> : null}
        </div>
      </div>
      {current ? <div className="dh-featured-wrap">
        <div className="dh-featured-track" style={{ transform: "translateX(-" + (slide * 100) + "%)" }} onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={(event) => { if (touchStart.current === null) return; const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current; if (Math.abs(delta) > 35) setSlide((value) => delta < 0 ? Math.min(value + 1, heroProducts.length - 1) : Math.max(value - 1, 0)); touchStart.current = null; }}>
          {heroProducts.map((product, index) => <div className={"dh-featured-card" + (index === slide ? " is-current" : "")} key={product.slug}>
            <Link href={"/p/" + product.slug} className="dh-featured-image">
              <Image src={product.image} alt={product.name} fill priority={index === 0} sizes="(max-width:700px) 82vw, 380px" unoptimized/>
            </Link>
            <div className="dh-featured-info"><span>{product.category}</span><b>{product.name}</b><strong>{money(product.price)}</strong></div>
          </div>)}
        </div>
        {heroProducts.length > 1 ? <div className="dh-carousel-controls"><div className="dh-dots">{heroProducts.map((p, index) => <button key={p.slug} className={index === slide ? "active" : ""} onClick={() => setSlide(index)} aria-label={"Produit " + (index + 1)}/>)}</div><button onClick={() => setSlide((slide + 1) % heroProducts.length)} aria-label="Produit suivant"><ArrowRight size={17}/></button></div> : null}
      </div> : <div className="dh-no-products"><Sofa size={30}/><p>Notre sélection sera bientôt disponible.</p></div>}
      {featured.length > 0 ? <p className="dh-selection-note">Une sélection de meubles disponibles dans notre catalogue.</p> : null}
    </section>

    {categories.length > 0 ? <section className="dh-section" id="collections">
      <div className="dh-section-heading"><div><span>EXPLORER</span><h2>Choisir par univers.</h2></div><Link href="/boutique">Toute la boutique <ArrowUpRight size={15}/></Link></div>
      <div className="dh-category-rail">{categories.map((category) => <Link className="dh-category-card" href="/boutique" key={category.name}>
        {category.image ? <span className="dh-category-image"><Image src={category.image} alt={category.name} fill sizes="(max-width:700px) 60vw, 240px" unoptimized/></span> : null}
        <span className="dh-category-title">{category.name}</span><small>{category.count} produit{category.count > 1 ? "s" : ""}</small>
      </Link>)}</div>
    </section> : null}

    {(featured.length ? featured : visible).length > 0 ? <section className="dh-section dh-products-section">
      <div className="dh-section-heading"><div><span>LA SÉLECTION DARIS</span><h2>À découvrir.</h2></div><Link href="/boutique">Voir tout <ArrowUpRight size={15}/></Link></div>
      <div className="dh-product-rail">{(featured.length ? featured : visible).slice(0, 8).map((product, index) => <ProductTile key={product.slug} product={product} priority={index === 0}/>)}</div>
    </section> : null}

    <section className="dh-how">
      <div className="dh-how-heading"><span>UN PARCOURS SIMPLE</span><h2>Choisir. Commander.<br/><em>Recevoir.</em></h2></div>
      <div className="dh-steps">
        <article><span className="dh-step-number">01</span><Sofa/><h3>Choisir</h3><p>Parcourez les photos et comparez les meubles.</p></article>
        <article><span className="dh-step-number">02</span><ShoppingBag/><h3>Commander</h3><p>Commandez directement sur le site ou contactez-nous.</p></article>
        <article><span className="dh-step-number">03</span><PackageCheck/><h3>Recevoir</h3><p>Retrouvez les informations de livraison au moment de votre commande.</p></article>
      </div>
      <Link className="dh-button-dark" href="/boutique">Commencer <ArrowUpRight size={17}/></Link>
    </section>

    <section className="dh-approach" id="atelier">
      <div><span>NOTRE APPROCHE</span><h2>Des pièces pour<br/><em>votre quotidien.</em></h2><p>Découvrez notre sélection et trouvez le meuble qui s’accorde à votre espace.</p><Link href="/boutique">Découvrir DARIS <ArrowUpRight size={16}/></Link></div>
      {visible[0] ? <Link href={"/p/" + visible[0].slug} className="dh-approach-image"><Image src={visible[0].image} alt={visible[0].name} fill sizes="(max-width:700px) 90vw, 520px" unoptimized/></Link> : null}
    </section>
    <section className="dh-final-cta"><div><span>UNE QUESTION ?</span><h2>Parlons de votre projet.</h2></div><div className="dh-final-actions">{waHref ? <a href={waHref} target="_blank" rel="noopener noreferrer">Parler sur WhatsApp <ArrowUpRight size={17}/></a> : null}{phone ? <a href={"tel:" + phone}>Appeler <ArrowUpRight size={17}/></a> : null}</div></section>
    {waHref && showWhatsApp ? <a className="dh-floating-wa" href={waHref} target="_blank" rel="noopener noreferrer" aria-label="Contacter DARIS sur WhatsApp"><MessageCircle size={22}/></a> : null}
    <MiniCart products={products}/>
  </div>;
}
