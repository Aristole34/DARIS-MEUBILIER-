"use client";
import Image from "next/image";
import {useState} from "react";

type Props={slug:string;name:string;price:number;images:string[];colors:string[];material?:string;dimensions?:string;cta:string};
export default function ProductMobileExperience({slug,name,price,images,colors,material,dimensions,cta}:Props){
 const [active,setActive]=useState(0);const [color,setColor]=useState(colors[0]||"");const [qty,setQty]=useState(1);const [added,setAdded]=useState(false);
 const money=new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(price);
 function add(){try{const raw=JSON.parse(localStorage.getItem("daris-cart")||"[]");const cart=Array.isArray(raw)?raw:[];const key=color;const found=cart.find((x:any)=>x.slug===slug&&String(x.selected_options?.color||"")===key);if(found)found.quantity=Math.min(20,Number(found.quantity||1)+qty);else cart.push({slug,quantity:qty,selected_options:color?{color}:undefined});localStorage.setItem("daris-cart",JSON.stringify(cart));window.dispatchEvent(new Event("daris-cart-updated"));setAdded(true);window.setTimeout(()=>setAdded(false),1800);}catch{}}
 function order(){add();window.location.href="/checkout?cart=1";}
 return <div className="dar-product-app">
  <div className="dar-product-gallery"><div className="dar-product-main-image">{images[active]?<Image src={images[active]} alt={name+" — photo "+(active+1)} fill priority unoptimized sizes="(max-width:800px) 100vw, 55vw"/>:<div className="dar-product-no-image">DARIS</div>}<span className="dar-gallery-count">{active+1} / {Math.max(images.length,1)}</span></div>{images.length>1?<div className="dar-product-thumbs">{images.map((src,i)=><button type="button" key={src+i} className={active===i?"active":""} onClick={()=>setActive(i)} aria-label={"Voir la photo "+(i+1)}><Image src={src} alt="" fill unoptimized sizes="76px"/></button>)}</div>:null}</div>
  <div className="dar-product-info"><p className="eyebrow">DARIS / MOBILIER</p><h1>{name}</h1><p className="dar-product-intro">Une pièce soigneusement sélectionnée pour apporter confort, caractère et fonctionnalité à votre intérieur.</p><div className="dar-product-price">{money}</div>
   {colors.length>0?<div className="dar-product-option"><b>Couleur / finition</b><div>{colors.map(x=><button type="button" key={x} className={color===x?"selected":""} onClick={()=>setColor(x)}>{x}</button>)}</div></div>:null}
   <div className="dar-product-qty"><b>Quantité</b><div><button type="button" onClick={()=>setQty(Math.max(1,qty-1))} aria-label="Diminuer">−</button><span>{qty}</span><button type="button" onClick={()=>setQty(Math.min(20,qty+1))} aria-label="Augmenter">＋</button></div></div>
   <button className="dar-product-add" type="button" onClick={add}>{added?"Ajouté au panier ✓":"Ajouter au panier"} <span>＋</span></button>
   <button className="dar-product-order" type="button" onClick={order}>{cta||"Commander maintenant"} ↗</button>
   <p className="dar-product-trust">Commande confirmée par notre équipe · Livraison selon votre wilaya</p>
   <div className="dar-product-description"><h2>Description</h2><p>{material?<><b>Matière : </b>{material}. </>:null}{dimensions?<><b>Dimensions : </b>{dimensions}. </>:null}Contactez notre équipe pour confirmer les finitions, la disponibilité et les détails de livraison.</p></div>
  </div>
 </div>;
}
