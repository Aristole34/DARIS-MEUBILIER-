"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ShoppingBag} from "lucide-react";
type CartItem={quantity?:number};
function countItems(){try{const value=JSON.parse(localStorage.getItem("daris-cart")||"[]");if(!Array.isArray(value))return 0;return value.reduce((sum:number,item:CartItem)=>sum+Math.max(0,Math.floor(Number(item.quantity)||0)),0)}catch{return 0}}
export default function CartIndicator(){
 const [count,setCount]=useState(0);
 useEffect(()=>{const refresh=()=>setCount(countItems());refresh();window.addEventListener("daris-cart-updated",refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener("daris-cart-updated",refresh);window.removeEventListener("storage",refresh)}},[]);
 return <Link href="/panier" className="cart-nav" aria-label={count>0?"Voir le panier, "+count+" article(s)":"Voir le panier"}><ShoppingBag size={17} strokeWidth={1.8}/><span>Panier</span>{count>0?<span className="cart-count" aria-live="polite">{count}</span>:null}</Link>;
}