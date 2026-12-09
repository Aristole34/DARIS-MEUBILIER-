"use client";
const rawPhone=process.env.NEXT_PUBLIC_DARIS_PHONE||"0553186650";
const rawWhatsApp=process.env.NEXT_PUBLIC_DARIS_WHATSAPP||"0553186650";
function localPhone(value:string){return value.replace(/[^0-9+]/g,"");}
function whatsappNumber(value:string){const digits=value.replace(/\D/g,"");if(!digits)return "";return digits.startsWith("0")?"213"+digits.slice(1):digits;}
export default function ContactDock(){
 const phone=localPhone(rawPhone);
 const wa=whatsappNumber(rawWhatsApp);
 if(!phone&&!wa)return null;
 return <aside className="contact-dock" aria-label="Contact rapide">
  {phone?<a className="contact-call" href={"tel:"+phone}><span aria-hidden="true">☎</span><span>Appeler</span></a>:null}
  {wa?<a className="contact-whatsapp" href={"https://wa.me/"+wa+"?text="+encodeURIComponent("Bonjour DARIS, je souhaite des informations sur un produit.")} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">◉</span><span>WhatsApp · Réponse rapide</span><b>↗</b></a>:null}
 </aside>;
}