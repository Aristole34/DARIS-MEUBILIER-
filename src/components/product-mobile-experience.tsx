"use client";
import Image from "next/image";
import {useState} from "react";
type Props={slug:string;name:string;price:number;images:string[];colors:string[];material?:string;dimensions?:string;cta:string;description?:string};
export default function ProductMobileExperience({slug,name,price,images,colors,material,dimensions,cta,description}:Props){
 const [active,setActive]=useState(0);const [color,setColor]=useState(colors[0]||"");
 const money=new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(price);
 function order(){try{const item={slug,quantity:1,selected_options:color?{color}:undefined};localStorage.setItem("daris-cart",JSON.stringify([item]));window.location.href="/checkout?cart=1";}catch{window.location.href="/checkout?cart=1";}}
 return <div className="dar-product-app">
  <div className="dar-product-gallery"><div className="dar-product-main-image">{images[active]?<Image src={images[active]} alt={name+" — photo "+(active+1)} fill priority unoptimized sizes="(max-width:800px) 100vw, 55vw"/>:<div className="dar-product-no-image">DARIS</div>}<span className="dar-gallery-count">{active+1} / {Math.max(images.length,1)}</span></div>{images.length>1?<div className="dar-product-thumbs">{images.map((src,i)=><button type="button" key={src+i} className={active===i?"active":""} onClick={()=>setActive(i)} aria-label={"Voir la photo "+(i+1)}><Image src={src} alt="" fill unoptimized sizes="76px"/></button>)}</div>:null}</div>
  <div className="dar-product-info"><p className="eyebrow">DARIS / MOBILIER</p><h1>{name}</h1>{description?<p className="dar-product-intro">{description}</p>:null}<div className="dar-product-price">{money}</div>
   {colors.length>0?<div className="dar-product-option"><b>Couleur / finition</b><div>{colors.map(x=><button type="button" key={x} className={color===x?"selected":""} onClick={()=>setColor(x)}>{x}</button>)}</div></div>:null}
   <button className="dar-product-order" type="button" onClick={order}>{cta||"Commander"} <span>↗</span></button>
   <p className="dar-product-trust">Commande sans paiement en ligne · Notre équipe vous contacte pour confirmer la disponibilité et la livraison.</p>
   <div className="dar-product-description"><h2>Détails du produit</h2><p>{material?<><b>Matière : </b>{material}. </>:null}{dimensions?<><b>Dimensions : </b>{dimensions}. </>:null}Photos et informations du produit. Pour toute précision, notre équipe vous contactera après réception de votre demande.</p></div>
  </div>
 </div>;
}
