"use client";
import {useEffect,useMemo,useState} from "react";
type Product={slug:string;name:string;price:number};
type Item={slug:string;quantity:number;selected_options?:{color?:string}};
const WILAYAS=["Adrar","Chlef","Laghouat","Oum El Bouaghi","Batna","Béjaïa","Biskra","Béchar","Blida","Bouira","Tamanrasset","Tébessa","Tlemcen","Tiaret","Tizi Ouzou","Alger","Djelfa","Jijel","Sétif","Saïda","Skikda","Sidi Bel Abbès","Annaba","Guelma","Constantine","Médéa","Mostaganem","M'Sila","Mascara","Ouargla","Oran","El Bayadh","Illizi","Bordj Bou Arréridj","Boumerdès","El Tarf","Tindouf","Tissemsilt","El Oued","Khenchela","Souk Ahras","Tipaza","Mila","Aïn Defla","Naâma","Aïn Témouchent","Ghardaïa","Relizane","Timimoun","Bordj Badji Mokhtar","Ouled Djellal","Béni Abbès","In Salah","In Guezzam","Touggourt","Djanet","El M'Ghair","El Meniaa"];
export default function CartCheckoutForm({products,action}:{products:Product[];action:(data:FormData)=>void|Promise<void>}){
 const [items,setItems]=useState<Item[]>([]);
 const [ready,setReady]=useState(false);
 const [delivery,setDelivery]=useState("home");
 useEffect(()=>{try{const raw=JSON.parse(localStorage.getItem("daris-cart")||"[]");setItems(Array.isArray(raw)?raw:[])}catch{setItems([])}setReady(true)},[]);
 const valid=useMemo(()=>items.filter(i=>products.some(p=>p.slug===i.slug)&&Number.isInteger(i.quantity)&&i.quantity>0&&i.quantity<=20),[items,products]);
 const invalidItems=useMemo(()=>items.filter(i=>!products.some(p=>p.slug===i.slug)||!Number.isInteger(i.quantity)||i.quantity<1||i.quantity>20),[items,products]);
 const total=valid.reduce((sum,i)=>sum+(products.find(p=>p.slug===i.slug)?.price||0)*i.quantity,0);
 const money=(n:number)=>new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(n);
 if(!ready)return <div className="admin-panel">Chargement de votre panier…</div>;
 if(!valid.length)return <div className="admin-panel"><p>Votre panier est vide ou ne contient plus de produits disponibles.</p><a className="btn" href="/boutique">Retour à la boutique</a></div>;
 return <div className="checkout-layout">
  <aside className="checkout-summary">
   <div className="checkout-summary-head"><p className="eyebrow">VOTRE SÉLECTION</p><span>{valid.reduce((n,i)=>n+i.quantity,0)} article(s)</span></div>
   {valid.map((i,index)=>{const p=products.find(x=>x.slug===i.slug)!;return <div className="checkout-line" key={i.slug+index}><span>{p.name} × {i.quantity}{i.selected_options?.color?" · "+i.selected_options.color:""}</span><b>{money(p.price*i.quantity)}</b></div>})}
   <div className="checkout-total"><span>Sous-total</span><strong>{money(total)}</strong></div>
   <p>Les frais de livraison seront confirmés selon votre wilaya et le mode choisi. Aucun frais estimé ne sera ajouté sans confirmation.</p>
   <div className="checkout-secure-note"><span>✓</span><div><b>Commande sans paiement en ligne</b><small>Notre équipe vous contacte pour confirmer la disponibilité et la livraison.</small></div></div>
  </aside>
  <form className="admin-panel checkout-form checkout-fields" action={action}>
   {invalidItems.length>0?<div className="form-error" role="alert">{invalidItems.length} article(s) ne sont plus disponibles ou ont une quantité invalide. Retournez au <a href="/panier">panier</a> pour les retirer avant de commander.</div>:null}
   <div className="checkout-form-heading"><p className="eyebrow">ÉTAPE FINALE</p><h2>Où livrer votre commande ?</h2><p>Renseignez vos coordonnées pour que notre équipe puisse vous joindre.</p></div>
   <div className="checkout-field"><label htmlFor="customer_name">Nom et prénom</label><input id="customer_name" name="customer_name" placeholder="Ex. Mohamed Benali" autoComplete="name" required minLength={2}/></div>
   <div className="checkout-field"><label htmlFor="phone">Numéro de téléphone</label><input id="phone" name="phone" placeholder="05  XX XX XX XX" type="tel" inputMode="tel" autoComplete="tel" pattern="0[567][0-9]{8}" title="Entrez un numéro algérien à 10 chiffres commençant par 05, 06 ou 07." required/><small>Format accepté : 05, 06 ou 07 suivi de 8 chiffres.</small></div>
   <div className="checkout-field"><label htmlFor="wilaya">Wilaya</label><select id="wilaya" name="wilaya" defaultValue="" required><option value="" disabled>Choisir votre wilaya</option>{WILAYAS.map((w,i)=><option key={w} value={w}>{String(i+1).padStart(2,"0")} — {w}</option>)}</select></div>
   <div className="checkout-field"><label htmlFor="commune">Commune</label><input id="commune" name="commune" placeholder="Votre commune" autoComplete="address-level2" required minLength={2}/></div>
   <fieldset className="delivery-choice"><legend>Mode de livraison</legend><label className={delivery==="home"?"selected":""}><input type="radio" name="delivery_method_choice" checked={delivery==="home"} onChange={()=>setDelivery("home")}/><span><b>À domicile</b><small>Livraison à votre adresse</small></span></label><label className={delivery==="stopdesk"?"selected":""}><input type="radio" name="delivery_method_choice" checked={delivery==="stopdesk"} onChange={()=>setDelivery("stopdesk")}/><span><b>Stopdesk</b><small>Retrait auprès du point relais</small></span></label></fieldset>
   <input type="hidden" name="delivery_method" value={delivery}/>
   {delivery==="home"?<div className="checkout-field"><label htmlFor="address">Adresse complète</label><textarea id="address" name="address" placeholder="Rue, numéro, quartier, repère…" autoComplete="street-address" rows={3} required minLength={3}/></div>:<div className="checkout-info">Le point Stopdesk sera confirmé avec vous par notre équipe après réception de la demande.</div>}
   <div className="checkout-field"><label htmlFor="notes">Instructions complémentaires <span>(facultatif)</span></label><textarea id="notes" name="notes" placeholder="Couleur souhaitée, précision sur l’adresse…" rows={3}/></div>
   <input type="hidden" name="items" value={JSON.stringify(valid)}/>
   <button className="btn checkout-submit" type="submit" disabled={invalidItems.length>0}>Envoyer ma demande de commande <span>↗</span></button>
   <small className="checkout-legal">En envoyant cette demande, vous autorisez DARIS à vous contacter pour confirmer les détails de votre commande.</small>
  </form>
 </div>;
}
