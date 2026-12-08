"use server";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export async function submitOrder(formData:FormData){
 const supabase=await createClient();
 const customer_name=String(formData.get("customer_name")||"").trim();
 const phone=String(formData.get("phone")||"").trim();
 const wilaya=String(formData.get("wilaya")||"").trim();
 const commune=String(formData.get("commune")||"").trim();
 const address=String(formData.get("address")||"").trim();
 const notes=String(formData.get("notes")||"").trim();
 const delivery_method=String(formData.get("delivery_method")||"home");
 let items:{slug:string;quantity:number}[]=[];
 try{items=JSON.parse(String(formData.get("items")||"[]"));}catch{redirect("/checkout?error=invalid");}
 if(customer_name.length<2||!/^0[567][0-9]{8}$/.test(phone)||wilaya.length<2||commune.length<2||!Array.isArray(items)||items.length<1||items.length>30||(delivery_method!=="home"&&delivery_method!=="stopdesk")||(delivery_method==="home"&&address.length<3))redirect("/checkout?error=invalid");
 const safeItems=items.map(i=>({slug:String(i.slug||"").trim(),quantity:Number(i.quantity)}));
 if(safeItems.some(i=>!i.slug||!Number.isInteger(i.quantity)||i.quantity<1||i.quantity>20))redirect("/checkout?error=invalid");
 const {data,error}=await supabase.rpc("submit_daris_cart_order",{p_customer_name:customer_name,p_phone:phone,p_wilaya:wilaya,p_commune:commune,p_address:address,p_delivery_method:delivery_method,p_items:safeItems,p_notes:notes||null});
 if(error){const m=error.message||"";if(m.includes("INSUFFICIENT_STOCK"))redirect("/checkout?error=stock");if(m.includes("PRODUCT_UNAVAILABLE"))redirect("/checkout?error=unavailable");if(m.includes("INVALID_ORDER_DETAILS"))redirect("/checkout?error=invalid");redirect("/checkout?error=submit");}
 const number=(data as {order_number?:string}|null)?.order_number;if(!number)redirect("/checkout?error=submit");redirect("/checkout/success?order="+encodeURIComponent(number));
}