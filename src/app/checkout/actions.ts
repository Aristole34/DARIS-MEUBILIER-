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
  const product_slug=String(formData.get("product_slug")||"").trim();
  const quantity=Number(formData.get("quantity")||1);
  const delivery_method=String(formData.get("delivery_method")||"home");
  if(customer_name.length<2||!/^0[567][0-9]{8}$/.test(phone)||wilaya.length<2||commune.length<2||!product_slug||!Number.isInteger(quantity)||quantity<1||quantity>20||(delivery_method!=="home"&&delivery_method!=="stopdesk")||(delivery_method==="home"&&address.length<3)) redirect("/checkout?error=invalid");
  const {data,error}=await supabase.rpc("submit_daris_order",{
    p_customer_name:customer_name,p_phone:phone,p_wilaya:wilaya,p_commune:commune,
    p_address:address,p_delivery_method:delivery_method,p_product_slug:product_slug,
    p_quantity:quantity,p_notes:notes||null
  });
  if(error){
    const message=error.message||"";
    if(message.includes("INSUFFICIENT_STOCK")) redirect("/checkout?error=stock");
    if(message.includes("PRODUCT_UNAVAILABLE")) redirect("/checkout?error=unavailable");
    if(message.includes("INVALID_ORDER_DETAILS")) redirect("/checkout?error=invalid");
    redirect("/checkout?error=submit");
  }
  const orderNumber=(data as {order_number?:string}|null)?.order_number;
  if(!orderNumber) redirect("/checkout?error=submit");
  redirect("/checkout/success?order="+encodeURIComponent(orderNumber));
}