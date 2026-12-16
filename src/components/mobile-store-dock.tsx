"use client";import Link from "next/link";import {usePathname} from "next/navigation";import {useEffect,useMemo,useState} from "react";import {House,Box,ShoppingCart,ArrowRight,Heart,ClipboardList,UserRound} from "lucide-react";
type Product={slug:string;name:string;price:number;image:string};type Item={slug:string;quantity:number};const money=(n:number)=>new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(n);
export function MobileTabBar(){const path=usePathname();return <nav className="dar-mobile-tabs" aria-label="Navigation mobile"><Link href="/" aria-current={path==="/"?"page":undefined} aria-label="Accueil"><House/><span>Home</span></Link><Link href="/boutique" aria-current={path.startsWith("/boutique")?"page":undefined} aria-label="Boutique"><Box/><span>Shop</span></Link><Link href="/favoris" aria-current={path.startsWith("/favoris")?"page":undefined} aria-label="Favoris"><Heart/><span>Favoris</span></Link><Link href="/commandes" aria-current={path.startsWith("/commandes")?"page":undefined} aria-label="Commandes"><ClipboardList/><span>Orders</span></Link><Link href="/profil" aria-current={path.startsWith("/profil")?"page":undefined} aria-label="Profil"><UserRound/><span>Profile</span></Link></nav>}
export default function StickyMiniCart({products}:{products:Product[]}) {
  const [items,setItems]=useState<Item[]>([]);
  useEffect(()=>{
    const refresh=()=>{
      try {
        const value=JSON.parse(localStorage.getItem("daris-cart")||"[]");
        setItems(Array.isArray(value)?value:[]);
      } catch { setItems([]); }
    };
    refresh();
    window.addEventListener("daris-cart-updated",refresh);
    window.addEventListener("storage",refresh);
    return ()=>{
      window.removeEventListener("daris-cart-updated",refresh);
      window.removeEventListener("storage",refresh);
    };
  },[]);
  const rows=useMemo(()=>items.map(item=>({...item,product:products.find(product=>product.slug===item.slug)})),[items,products]);
  const validRows=rows.filter(row=>row.product);
  const count=validRows.reduce((sum,row)=>sum+Math.max(0,Number(row.quantity)||0),0);
  const unavailable=rows.filter(row=>!row.product).length;
  const total=validRows.reduce((sum,row)=>sum+row.product!.price*Math.max(0,Number(row.quantity)||0),0);
  const first=validRows[0]?.product;
  if(!count&&!unavailable)return null;
  return <aside className="dar-sticky-cart" aria-live="polite">
    <div className="dar-sticky-thumb">{first?.image?<img src={first.image} alt=""/>:<span>d.</span>}</div>
    <div className="dar-sticky-info">
      <b>{unavailable?unavailable+" article(s) à vérifier":count+" "+(count===1?"article":"articles")+" dans le panier"}</b>
      <span>{money(total)}</span>
    </div>
    <Link href="/panier">Vérifier panier <ArrowRight size={15}/></Link>
  </aside>;
}