"use client";
import Link from "next/link";
import {useState} from "react";
type Props={product:{slug:string;name:string;price:number;image:string};colors:string[]};
type CartItem={slug:string;quantity:number;selected_options?:{color?:string}};
export default function ProductBuyBox({product,colors}:Props){
 const [color,setColor]=useState(colors[0]||"");
 const [added,setAdded]=useState(false);
 function add(goToCheckout=false){
  try{
   const raw=JSON.parse(localStorage.getItem("daris-cart")||"[]");
   const current=Array.isArray(raw)?raw as CartItem[]:[];
   const found=current.find(x=>x.slug===product.slug&&(x.selected_options?.color||"")===color);
   if(found)found.quantity=Math.min(20,Number(found.quantity||1)+1);
   else current.push({slug:product.slug,quantity:1,selected_options:color?{color}:{}});
   localStorage.setItem("daris-cart",JSON.stringify(current));
   window.dispatchEvent(new Event("daris-cart-updated"));
   if(goToCheckout){window.location.href="/checkout?cart=1";return;}
   setAdded(true);
  }catch{setAdded(false);}
 }
 return <div className="buy-box">
  {colors.length?<div className="color-picker"><b>Choisissez votre finition</b><div>{colors.map(c=><button type="button" key={c} className={color===c?"selected":""} aria-pressed={color===c} onClick={()=>setColor(c)}>{c}</button>)}</div></div>:null}
  <div className="product-buy-actions">
   <button className="btn product-add-button" type="button" onClick={()=>add(false)}>{added?"Ajouté au panier ✓":"Ajouter au panier"} <span>＋</span></button>
   <button className="btn product-order-button" type="button" onClick={()=>add(true)}>Commander maintenant <span>↗</span></button>
  </div>
  {added?<div className="added-confirmation" role="status">Votre pièce est dans le panier. <Link href="/panier">Voir le panier ↗</Link></div>:null}
  <p className="buy-help">Besoin d’aide ? Consultez <Link href="/comment-commander">notre guide de commande</Link>.</p>
 </div>;
}